import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { parseKycData } from "@/lib/kyc";
import { readFileByKey } from "@/lib/storage";

export const runtime = "nodejs";

// Serves the identity document uploaded for a formation's KYC step.
// `[id]` is the CompanyFormation id; access is restricted to its owner.
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user?.id) return new Response("Unauthorized", { status: 401 });

  const { id } = await params;
  const formation = await prisma.companyFormation.findUnique({
    where: { id },
    select: { userId: true, kycData: true },
  });
  if (!formation || formation.userId !== session.user.id) {
    return new Response("Not found", { status: 404 });
  }

  const kyc = parseKycData(formation.kycData);
  if (!kyc?.documentKey) return new Response("No document", { status: 404 });

  let data: Buffer;
  try {
    data = await readFileByKey(kyc.documentKey);
  } catch {
    return new Response("File missing", { status: 404 });
  }

  const mime = kyc.documentKey.endsWith(".pdf")
    ? "application/pdf"
    : kyc.documentKey.endsWith(".png")
      ? "image/png"
      : kyc.documentKey.endsWith(".webp")
        ? "image/webp"
        : kyc.documentKey.endsWith(".heic")
          ? "image/heic"
          : "image/jpeg";

  return new Response(new Uint8Array(data), {
    headers: {
      "Content-Type": mime,
      "Content-Disposition": `inline; filename="${encodeURIComponent(kyc.documentFileName || "identity-document")}"`,
      "Cache-Control": "private, max-age=3600",
    },
  });
}
