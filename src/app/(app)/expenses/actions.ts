"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import {
  ACCEPTED_RECEIPT_MIME,
  MAX_RECEIPT_BYTES,
  deleteFile,
  extensionForMime,
  saveFile,
} from "@/lib/storage";
import { extractExpenseFromFile, isExpenseCategory } from "@/lib/expenses";
import { parsePence } from "@/lib/utils";

// --- upload + auto-extract ------------------------------------------------

export async function uploadReceiptAction(formData: FormData) {
  const user = await requireUser();
  const file = formData.get("file");

  if (!(file instanceof File) || file.size === 0) {
    redirect("/expenses?error=nofile");
  }
  if (file.size > MAX_RECEIPT_BYTES) {
    redirect("/expenses?error=toolarge");
  }
  const mimeType = file.type || "application/octet-stream";
  if (!ACCEPTED_RECEIPT_MIME.includes(mimeType)) {
    redirect("/expenses?error=badtype");
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const extracted = await extractExpenseFromFile(buffer, mimeType);

  const expense = await prisma.expense.create({
    data: {
      userId: user.id,
      vendor: extracted.vendor || null,
      description: extracted.description || null,
      category: extracted.category,
      amountPence: extracted.amountPence,
      vatPence: extracted.vatPence,
      currency: extracted.currency,
      date: extracted.date ? new Date(extracted.date) : null,
      status: "pending",
      lineItems:
        extracted.lineItems.length > 0
          ? (extracted.lineItems as unknown as Prisma.InputJsonValue)
          : undefined,
    },
  });

  const ext = extensionForMime(mimeType);
  const receipt = await prisma.receipt.create({
    data: {
      expenseId: expense.id,
      fileName: file.name || `receipt.${ext}`,
      storedPath: "",
      mimeType,
      sizeBytes: file.size,
    },
  });

  const key = `${user.id}/${receipt.id}.${ext}`;
  await saveFile(key, buffer, mimeType);
  await prisma.receipt.update({
    where: { id: receipt.id },
    data: {
      storedPath: key,
      rawExtraction:
        extracted.raw == null ? undefined : (extracted.raw as Prisma.InputJsonValue),
    },
  });

  revalidatePath("/expenses");
  revalidatePath("/dashboard");
  redirect(`/expenses/${expense.id}?new=1`);
}

export async function addManualExpenseAction() {
  const user = await requireUser();
  const expense = await prisma.expense.create({
    data: { userId: user.id, category: "Uncategorised", status: "pending", currency: "GBP" },
  });
  redirect(`/expenses/${expense.id}?new=1`);
}

// --- edit -----------------------------------------------------------------

export type ExpenseFormState = { error?: string; fieldErrors?: Record<string, string>; ok?: boolean };

const editSchema = z.object({
  vendor: z.string().trim().max(200).optional(),
  description: z.string().trim().max(300).optional(),
  category: z.string().trim().min(1, "Choose a category."),
  date: z
    .string()
    .trim()
    .optional()
    .refine((v) => !v || /^\d{4}-\d{2}-\d{2}$/.test(v), "Enter a valid date."),
  amount: z.string().trim().min(1, "Enter the total amount."),
  vat: z.string().trim().optional(),
  currency: z.string().trim().min(2).max(3).optional(),
  notes: z.string().trim().max(2000).optional(),
  status: z.enum(["pending", "reviewed"]).default("pending"),
});

export async function updateExpenseAction(
  _prev: ExpenseFormState,
  formData: FormData,
): Promise<ExpenseFormState> {
  const user = await requireUser();
  const id = String(formData.get("id") ?? "");
  const expense = await prisma.expense.findUnique({ where: { id } });
  if (!expense || expense.userId !== user.id) redirect("/expenses");

  const parsed = editSchema.safeParse({
    vendor: formData.get("vendor"),
    description: formData.get("description"),
    category: formData.get("category"),
    date: formData.get("date"),
    amount: formData.get("amount"),
    vat: formData.get("vat"),
    currency: formData.get("currency"),
    notes: formData.get("notes"),
    status: formData.get("status") ?? "pending",
  });
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const k = issue.path[0];
      if (typeof k === "string" && !fieldErrors[k]) fieldErrors[k] = issue.message;
    }
    return { fieldErrors };
  }

  const category = isExpenseCategory(parsed.data.category) ? parsed.data.category : "Uncategorised";
  const amountPence = parsePence(parsed.data.amount);
  if (amountPence <= 0) return { fieldErrors: { amount: "Amount must be greater than zero." } };
  const vatPence = parsed.data.vat ? parsePence(parsed.data.vat) : 0;

  await prisma.expense.update({
    where: { id },
    data: {
      vendor: parsed.data.vendor || null,
      description: parsed.data.description || null,
      category,
      date: parsed.data.date ? new Date(parsed.data.date) : null,
      amountPence,
      vatPence: vatPence > 0 ? vatPence : null,
      currency: (parsed.data.currency || expense.currency || "GBP").toUpperCase().slice(0, 3),
      notes: parsed.data.notes || null,
      status: parsed.data.status,
    },
  });

  revalidatePath("/expenses");
  revalidatePath(`/expenses/${id}`);
  revalidatePath("/dashboard");
  return { ok: true };
}

export async function markReviewedAction(formData: FormData) {
  const user = await requireUser();
  const id = String(formData.get("id") ?? "");
  const expense = await prisma.expense.findUnique({ where: { id } });
  if (expense && expense.userId === user.id) {
    await prisma.expense.update({ where: { id }, data: { status: "reviewed" } });
  }
  revalidatePath("/expenses");
  revalidatePath(`/expenses/${id}`);
  redirect("/expenses");
}

// --- delete ---------------------------------------------------------------

export async function deleteExpenseAction(formData: FormData) {
  const user = await requireUser();
  const id = String(formData.get("id") ?? "");
  const expense = await prisma.expense.findUnique({ where: { id }, include: { receipt: true } });
  if (expense && expense.userId === user.id) {
    if (expense.receipt?.storedPath) await deleteFile(expense.receipt.storedPath);
    await prisma.expense.delete({ where: { id } });
  }
  revalidatePath("/expenses");
  revalidatePath("/dashboard");
  redirect("/expenses");
}
