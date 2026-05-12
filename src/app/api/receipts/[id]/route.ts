import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { readFileByKey } from "@/lib/storage";

export const runtime = "nodejs";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user?.id) return new Response("Unauthorized", { status: 401 });

  const { id } = await params;
  const receipt = await prisma.receipt.findUnique({
    where: { id },
    include: { expense: { select: { userId: true } } },
  });
  if (!receipt || receipt.expense.userId !== session.user.id || !receipt.storedPath) {
    return new Response("Not found", { status: 404 });
  }

  let data: Buffer;
  try {
    data = await readFileByKey(receipt.storedPath);
  } catch {
    return new Response("File missing", { status: 404 });
  }

  return new Response(new Uint8Array(data), {
    headers: {
      "Content-Type": receipt.mimeType || "application/octet-stream",
      "Content-Disposition": `inline; filename="${encodeURIComponent(receipt.fileName)}"`,
      "Cache-Control": "private, max-age=3600",
    },
  });
}
