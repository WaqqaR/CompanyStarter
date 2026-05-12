import { mkdir, readFile, writeFile, unlink } from "node:fs/promises";
import path from "node:path";

/**
 * Tiny local file store for uploaded receipts. Files live under ./uploads
 * (gitignored). In production you'd swap this for S3 / R2 / Blob storage —
 * keep the same interface and only this file changes.
 */

const UPLOAD_ROOT = path.join(process.cwd(), "uploads");

/** Storage key, relative to the upload root, e.g. "user123/abc.png". */
function fullPath(key: string): string {
  const resolved = path.resolve(UPLOAD_ROOT, key);
  if (!resolved.startsWith(path.resolve(UPLOAD_ROOT) + path.sep)) {
    throw new Error("Invalid storage key");
  }
  return resolved;
}

export async function saveFile(key: string, data: Buffer | Uint8Array): Promise<void> {
  const p = fullPath(key);
  await mkdir(path.dirname(p), { recursive: true });
  await writeFile(p, data);
}

export async function readFileByKey(key: string): Promise<Buffer> {
  return readFile(fullPath(key));
}

export async function deleteFile(key: string): Promise<void> {
  try {
    await unlink(fullPath(key));
  } catch {
    // already gone — fine
  }
}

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
