import { mkdir, readFile, writeFile, unlink } from "node:fs/promises";
import path from "node:path";
import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";

/**
 * Storage for uploaded receipts.
 *
 *  - If R2 / S3 credentials are configured (R2_BUCKET + R2_ACCESS_KEY_ID +
 *    R2_SECRET_ACCESS_KEY, plus R2_ACCOUNT_ID or S3_ENDPOINT) we store objects
 *    there. This is what you want in production / on serverless.
 *  - Otherwise we fall back to the local ./uploads directory (gitignored) — fine
 *    for local dev and VPS deployments, but the disk is ephemeral on
 *    Vercel/Netlify, so configure R2 there.
 *
 * The public interface (saveFile / readFileByKey / deleteFile) is identical
 * regardless of backend, so callers don't care which is in use.
 */

// --- backend selection ----------------------------------------------------

const R2_ACCOUNT_ID = process.env.R2_ACCOUNT_ID?.trim();
const R2_BUCKET = process.env.R2_BUCKET?.trim();
const R2_ACCESS_KEY_ID = process.env.R2_ACCESS_KEY_ID?.trim();
const R2_SECRET_ACCESS_KEY = process.env.R2_SECRET_ACCESS_KEY?.trim();
const S3_ENDPOINT =
  process.env.S3_ENDPOINT?.trim() ||
  (R2_ACCOUNT_ID ? `https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com` : "");

const useS3 = Boolean(R2_BUCKET && R2_ACCESS_KEY_ID && R2_SECRET_ACCESS_KEY && S3_ENDPOINT);

export const storageBackend: "r2" | "local" = useS3 ? "r2" : "local";

let s3: S3Client | null = null;
function getS3(): S3Client {
  if (!s3) {
    s3 = new S3Client({
      region: process.env.AWS_REGION || "auto",
      endpoint: S3_ENDPOINT,
      forcePathStyle: true,
      credentials: {
        accessKeyId: R2_ACCESS_KEY_ID!,
        secretAccessKey: R2_SECRET_ACCESS_KEY!,
      },
    });
  }
  return s3;
}

// --- local backend --------------------------------------------------------

const UPLOAD_ROOT = path.join(process.cwd(), "uploads");

function localPath(key: string): string {
  const resolved = path.resolve(UPLOAD_ROOT, key);
  if (!resolved.startsWith(path.resolve(UPLOAD_ROOT) + path.sep)) {
    throw new Error("Invalid storage key");
  }
  return resolved;
}

// --- public API -----------------------------------------------------------

export async function saveFile(
  key: string,
  data: Buffer | Uint8Array,
  contentType?: string,
): Promise<void> {
  if (useS3) {
    await getS3().send(
      new PutObjectCommand({
        Bucket: R2_BUCKET,
        Key: key,
        Body: data,
        ContentType: contentType,
      }),
    );
    return;
  }
  const p = localPath(key);
  await mkdir(path.dirname(p), { recursive: true });
  await writeFile(p, data);
}

export async function readFileByKey(key: string): Promise<Buffer> {
  if (useS3) {
    const res = await getS3().send(new GetObjectCommand({ Bucket: R2_BUCKET, Key: key }));
    if (!res.Body) throw new Error("Empty object body");
    const bytes = await res.Body.transformToByteArray();
    return Buffer.from(bytes);
  }
  return readFile(localPath(key));
}

export async function deleteFile(key: string): Promise<void> {
  try {
    if (useS3) {
      await getS3().send(new DeleteObjectCommand({ Bucket: R2_BUCKET, Key: key }));
      return;
    }
    await unlink(localPath(key));
  } catch {
    // already gone — fine
  }
}

// --- mime helpers ---------------------------------------------------------

const EXT_BY_MIME: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/heic": "heic",
  "application/pdf": "pdf",
};

export function extensionForMime(mime: string): string {
  return EXT_BY_MIME[mime] ?? "bin";
}

export const ACCEPTED_RECEIPT_MIME = Object.keys(EXT_BY_MIME);
export const MAX_RECEIPT_BYTES = 8 * 1024 * 1024; // 8 MB
