"use client";

import { useActionState } from "react";
import { CheckCircle2 } from "lucide-react";
import { updateExpenseAction, type ExpenseFormState } from "../actions";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea, Label } from "@/components/ui/input";
import { EXPENSE_CATEGORIES } from "@/lib/expenses";

const initial: ExpenseFormState = {};

export function ExpenseForm({
  expense,
}: {
  expense: {
    id: string;
    vendor: string;
    description: string;
    category: string;
    date: string; // YYYY-MM-DD or ""
    amount: string; // decimal string
    vat: string; // decimal string or ""
    currency: string;
    notes: string;
    status: "pending" | "reviewed";
  };
}) {
  const [state, action, pending] = useActionState(updateExpenseAction, initial);
  const fe = state.fieldErrors ?? {};

  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="id" value={expense.id} />

      {state.ok && (
        <p className="flex items-center gap-2 rounded-lg bg-green-50 px-3 py-2 text-sm text-green-700">
          <CheckCircle2 className="h-4 w-4" /> Saved.
        </p>
      )}
      {state.error && (
        <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{state.error}</p>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Vendor" htmlFor="vendor" error={fe.vendor}>
          <Input id="vendor" name="vendor" defaultValue={expense.vendor} placeholder="e.g. Trainline" />
        </Field>
        <Field label="Date" htmlFor="date" error={fe.date}>
          <Input id="date" name="date" type="date" defaultValue={expense.date} />
        </Field>
      </div>

      <Field label="Description" htmlFor="description" error={fe.description}>
        <Input
          id="description"
          name="description"
          defaultValue={expense.description}
          placeholder="What was this for?"
        />
      </Field>

      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Category" htmlFor="category" error={fe.category}>
          <Select id="category" name="category" defaultValue={expense.category}>
            {EXPENSE_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={`Total (${expense.currency || "GBP"})`} htmlFor="amount" error={fe.amount}>
          <Input id="amount" name="amount" defaultValue={expense.amount} placeholder="0.00" inputMode="decimal" />
        </Field>
        <Field label="VAT (optional)" htmlFor="vat" error={fe.vat}>
          <Input id="vat" name="vat" defaultValue={expense.vat} placeholder="0.00" inputMode="decimal" />
        </Field>
      </div>

      <input type="hidden" name="currency" value={expense.currency || "GBP"} />

      <Field label="Notes (optional)" htmlFor="notes" error={fe.notes}>
        <Textarea id="notes" name="notes" defaultValue={expense.notes} rows={3} placeholder="Anything to remember about this expense…" />
      </Field>

      <div>
        <Label>Status</Label>
        <div className="flex gap-4 text-sm text-slate-700">
          <label className="flex items-center gap-2">
            <input type="radio" name="status" value="pending" defaultChecked={expense.status === "pending"} /> Needs review
          </label>
          <label className="flex items-center gap-2">
            <input type="radio" name="status" value="reviewed" defaultChecked={expense.status === "reviewed"} /> Reviewed
          </label>
        </div>
      </div>

      <Button type="submit" disabled={pending}>
        {pending ? "Saving…" : "Save changes"}
      </Button>
    </form>
  );
}
