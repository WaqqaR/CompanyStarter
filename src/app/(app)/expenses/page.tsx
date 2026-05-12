import Link from "next/link";
import type { Metadata } from "next";
import { Upload, ReceiptText, AlertTriangle, FileText, Plus } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { aiEnabled } from "@/lib/anthropic";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { formatMoney, formatDate } from "@/lib/utils";
import { MAX_RECEIPT_BYTES } from "@/lib/storage";
import { uploadReceiptAction, addManualExpenseAction } from "./actions";

export const metadata: Metadata = { title: "Expenses" };

const ERRORS: Record<string, string> = {
  nofile: "Please choose a file to upload.",
  toolarge: `That file is too large (max ${Math.round(MAX_RECEIPT_BYTES / (1024 * 1024))} MB).`,
  badtype: "Unsupported file type — upload a JPG, PNG, WEBP, HEIC or PDF.",
};

export default async function ExpensesPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const user = await requireUser();
  const { error } = await searchParams;

  const expenses = await prisma.expense.findMany({
    where: { userId: user.id },
    orderBy: [{ date: "desc" }, { createdAt: "desc" }],
    include: { receipt: true },
  });

  const totalPence = expenses.reduce((s, e) => s + e.amountPence, 0);
  const vatPence = expenses.reduce((s, e) => s + (e.vatPence ?? 0), 0);
  const pendingCount = expenses.filter((e) => e.status === "pending").length;

  const byCategory = new Map<string, number>();
  for (const e of expenses) byCategory.set(e.category, (byCategory.get(e.category) ?? 0) + e.amountPence);
  const categoryRows = [...byCategory.entries()].sort((a, b) => b[1] - a[1]);

  return (
    <div>
      <PageHeader
        title="Expenses"
        description="Upload a receipt or invoice — the details are read and categorised automatically."
        actions={
          <form action={addManualExpenseAction}>
            <Button type="submit" variant="outline">
              <Plus className="h-4 w-4" />
              Add manually
            </Button>
          </form>
        }
      />

      {error && ERRORS[error] && (
        <div className="mb-6 flex items-start gap-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
          {ERRORS[error]}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[1fr_280px]">
        <div className="space-y-6">
          {/* Upload */}
          <Card>
            <CardContent className="p-6">
              <form action={uploadReceiptAction} className="space-y-3">
                <label className="block text-sm font-medium text-slate-700">
                  Upload receipt / invoice
                </label>
                <div className="rounded-lg border-2 border-dashed border-slate-300 p-6 text-center">
                  <Upload className="mx-auto h-7 w-7 text-slate-400" />
                  <input
                    type="file"
                    name="file"
                    required
                    accept="image/jpeg,image/png,image/webp,image/gif,image/heic,application/pdf"
                    className="mx-auto mt-3 block w-full max-w-sm text-sm text-slate-600 file:mr-3 file:rounded-md file:border-0 file:bg-brand-600 file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-white hover:file:bg-brand-700"
                  />
                  <p className="mt-2 text-xs text-slate-400">
                    JPG, PNG, WEBP, HEIC or PDF · up to {Math.round(MAX_RECEIPT_BYTES / (1024 * 1024))} MB
                  </p>
                </div>
                <Button type="submit">
                  <ReceiptText className="h-4 w-4" />
                  Upload &amp; extract
                </Button>
                {!aiEnabled && (
                  <p className="text-xs text-amber-700">
                    No <code className="rounded bg-amber-50 px-1">ANTHROPIC_API_KEY</code> set — the
                    file is stored and an expense created, but you&apos;ll fill in the details yourself.
                  </p>
                )}
              </form>
            </CardContent>
          </Card>

          {/* List */}
          {expenses.length === 0 ? (
            <Card>
              <CardContent className="p-10 text-center text-sm text-slate-500">
                No expenses yet. Upload a receipt above to get started.
              </CardContent>
            </Card>
          ) : (
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-100 text-left text-xs uppercase tracking-wide text-slate-400">
                    <th className="px-4 py-2.5 font-medium">Vendor</th>
                    <th className="px-4 py-2.5 font-medium">Category</th>
                    <th className="px-4 py-2.5 font-medium">Date</th>
                    <th className="px-4 py-2.5 text-right font-medium">Amount</th>
                    <th className="px-4 py-2.5 font-medium" />
                  </tr>
                </thead>
                <tbody>
                  {expenses.map((e) => (
                    <tr key={e.id} className="border-b border-slate-50 last:border-0 hover:bg-slate-50">
                      <td className="px-4 py-3">
                        <Link href={`/expenses/${e.id}`} className="block">
                          <span className="flex items-center gap-2 font-medium text-slate-900">
                            {e.receipt ? (
                              <FileText className="h-3.5 w-3.5 text-slate-400" />
                            ) : (
                              <span className="h-3.5 w-3.5" />
                            )}
                            {e.vendor || "Untitled expense"}
                          </span>
                          {e.description && (
                            <span className="block truncate text-xs text-slate-500">{e.description}</span>
                          )}
                        </Link>
                      </td>
                      <td className="px-4 py-3">
                        <Badge tone="neutral">{e.category}</Badge>
                      </td>
                      <td className="px-4 py-3 text-slate-500">{e.date ? formatDate(e.date) : "—"}</td>
                      <td className="px-4 py-3 text-right font-medium text-slate-900">
                        {formatMoney(e.amountPence, e.currency)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {e.status === "pending" ? (
                          <Badge tone="amber">Needs review</Badge>
                        ) : (
                          <Badge tone="green">Reviewed</Badge>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Summary */}
        <div className="space-y-6">
          <Card>
            <CardContent className="space-y-3 p-5">
              <div>
                <p className="text-xs uppercase tracking-wide text-slate-400">Total recorded</p>
                <p className="text-2xl font-semibold text-slate-900">{formatMoney(totalPence)}</p>
              </div>
              <div className="flex justify-between text-sm text-slate-500">
                <span>VAT included</span>
                <span className="font-medium text-slate-700">{formatMoney(vatPence)}</span>
              </div>
              <div className="flex justify-between text-sm text-slate-500">
                <span>Expenses</span>
                <span className="font-medium text-slate-700">{expenses.length}</span>
              </div>
              {pendingCount > 0 && (
                <div className="flex justify-between text-sm">
                  <span className="text-amber-700">Awaiting review</span>
                  <span className="font-medium text-amber-700">{pendingCount}</span>
                </div>
              )}
            </CardContent>
          </Card>

          {categoryRows.length > 0 && (
            <Card>
              <CardContent className="p-5">
                <p className="mb-3 text-xs uppercase tracking-wide text-slate-400">By category</p>
                <ul className="space-y-2">
                  {categoryRows.map(([cat, amount]) => {
                    const pct = totalPence > 0 ? Math.round((amount / totalPence) * 100) : 0;
                    return (
                      <li key={cat}>
                        <div className="flex justify-between text-sm">
                          <span className="text-slate-600">{cat}</span>
                          <span className="font-medium text-slate-900">{formatMoney(amount)}</span>
                        </div>
                        <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-100">
                          <div className="h-full rounded-full bg-brand-500" style={{ width: `${pct}%` }} />
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
