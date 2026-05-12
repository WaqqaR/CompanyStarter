import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { ChevronLeft, Sparkles, FileText, Trash2 } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { aiEnabled } from "@/lib/anthropic";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatMoney } from "@/lib/utils";
import { ExpenseForm } from "./expense-form";
import { deleteExpenseAction, markReviewedAction } from "../actions";

export const metadata: Metadata = { title: "Expense" };

function toDateInput(d: Date | null): string {
  if (!d) return "";
  return d.toISOString().slice(0, 10);
}
function toDecimal(pence: number | null | undefined): string {
  if (pence == null) return "";
  return (pence / 100).toFixed(2);
}

type LineItem = { description: string; amountPence: number };
function parseLineItems(v: unknown): LineItem[] {
  if (!Array.isArray(v)) return [];
  return v
    .map((li) => {
      if (!li || typeof li !== "object") return null;
      const o = li as Record<string, unknown>;
      if (typeof o.description !== "string") return null;
      const amt = typeof o.amountPence === "number" ? o.amountPence : 0;
      return { description: o.description, amountPence: amt };
    })
    .filter((x): x is LineItem => x !== null);
}

export default async function ExpenseDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ new?: string }>;
}) {
  const user = await requireUser();
  const { id } = await params;
  const { new: isNew } = await searchParams;

  const expense = await prisma.expense.findUnique({ where: { id }, include: { receipt: true } });
  if (!expense || expense.userId !== user.id) redirect("/expenses");

  const lineItems = parseLineItems(expense.lineItems);
  const receipt = expense.receipt;
  const isImage = receipt?.mimeType.startsWith("image/");
  const isPdf = receipt?.mimeType === "application/pdf";

  return (
    <div>
      <div className="mb-4">
        <Link
          href="/expenses"
          className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-900"
        >
          <ChevronLeft className="h-4 w-4" /> Back to expenses
        </Link>
      </div>

      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          {expense.vendor || "Untitled expense"}{" "}
          <span className="text-slate-400">· {formatMoney(expense.amountPence, expense.currency)}</span>
        </h1>
        <div className="flex items-center gap-2">
          {expense.status === "pending" ? (
            <form action={markReviewedAction}>
              <input type="hidden" name="id" value={expense.id} />
              <Button type="submit" variant="outline" size="sm">
                Mark reviewed
              </Button>
            </form>
          ) : (
            <Badge tone="green">Reviewed</Badge>
          )}
          <form action={deleteExpenseAction}>
            <input type="hidden" name="id" value={expense.id} />
            <Button type="submit" variant="ghost" size="sm" className="text-red-600 hover:bg-red-50">
              <Trash2 className="h-4 w-4" /> Delete
            </Button>
          </form>
        </div>
      </div>

      {isNew && receipt && (
        <div className="mb-6 flex items-start gap-3 rounded-lg border border-brand-200 bg-brand-50 px-4 py-3 text-sm text-brand-800">
          <Sparkles className="mt-0.5 h-5 w-5 shrink-0" />
          <p>
            {aiEnabled
              ? "We read the receipt and filled in what we could — check the details below and adjust anything that's off, then mark it reviewed."
              : "Receipt saved. Add the details below (AI extraction is disabled — set ANTHROPIC_API_KEY to turn it on)."}
          </p>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        {/* Edit form */}
        <Card>
          <CardHeader>
            <CardTitle>Details</CardTitle>
          </CardHeader>
          <CardContent>
            <ExpenseForm
              expense={{
                id: expense.id,
                vendor: expense.vendor ?? "",
                description: expense.description ?? "",
                category: expense.category,
                date: toDateInput(expense.date),
                amount: toDecimal(expense.amountPence) || "0.00",
                vat: toDecimal(expense.vatPence),
                currency: expense.currency || "GBP",
                notes: expense.notes ?? "",
                status: expense.status === "reviewed" ? "reviewed" : "pending",
              }}
            />
            {lineItems.length > 0 && (
              <div className="mt-6">
                <p className="mb-2 text-xs uppercase tracking-wide text-slate-400">Extracted line items</p>
                <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200 text-sm">
                  {lineItems.map((li, i) => (
                    <li key={i} className="flex justify-between px-3 py-2">
                      <span className="text-slate-700">{li.description}</span>
                      <span className="text-slate-500">{formatMoney(li.amountPence, expense.currency)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Receipt preview */}
        <Card className="self-start">
          <CardHeader>
            <CardTitle className="text-base">Receipt</CardTitle>
          </CardHeader>
          <CardContent>
            {!receipt ? (
              <p className="text-sm text-slate-500">No file attached — this expense was added manually.</p>
            ) : (
              <div className="space-y-3">
                {isImage ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={`/api/receipts/${receipt.id}`}
                    alt={receipt.fileName}
                    className="w-full rounded-lg border border-slate-200"
                  />
                ) : isPdf ? (
                  <iframe
                    src={`/api/receipts/${receipt.id}`}
                    title={receipt.fileName}
                    className="h-96 w-full rounded-lg border border-slate-200"
                  />
                ) : (
                  <div className="flex items-center gap-2 rounded-lg border border-slate-200 p-3 text-sm text-slate-600">
                    <FileText className="h-4 w-4" /> {receipt.fileName}
                  </div>
                )}
                <a
                  href={`/api/receipts/${receipt.id}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-sm text-brand-600 hover:underline"
                >
                  <FileText className="h-4 w-4" /> Open original ({Math.max(1, Math.round(receipt.sizeBytes / 1024))} KB)
                </a>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
