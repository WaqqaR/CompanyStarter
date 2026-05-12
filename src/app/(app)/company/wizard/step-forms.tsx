"use client";

import { useActionState } from "react";
import {
  saveNameStep,
  saveOfficeStep,
  saveDirectorStep,
  saveSharesStep,
  saveActivitiesStep,
  submitFormationAction,
} from "../actions";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import type { WizardActionState } from "@/lib/company-wizard";

function ErrorBanner({ message }: { message?: string }) {
  if (!message) return null;
  return <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{message}</p>;
}

const emptyState: WizardActionState = {};

// --- Step 0: name ---------------------------------------------------------

export function NameStepForm({
  formationId,
  proposedName,
  nameAvailable,
  checked,
}: {
  formationId: string;
  proposedName: string;
  nameAvailable: boolean | null;
  checked: boolean;
}) {
  const [state, action, pending] = useActionState(saveNameStep, emptyState);
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="formationId" value={formationId} />
      <ErrorBanner message={state.error} />
      {checked && nameAvailable && !state.error && (
        <p className="rounded-lg bg-green-50 px-3 py-2 text-sm text-green-700">
          Good news — “{proposedName}” looks available.
        </p>
      )}
      <Field
        label="Proposed company name"
        htmlFor="proposedName"
        hint='Must end with "Ltd" or "Limited". Avoid sensitive words like "bank" or "royal".'
        error={state.fieldErrors?.proposedName}
      >
        <Input
          id="proposedName"
          name="proposedName"
          defaultValue={proposedName}
          placeholder="e.g. Bright Path Solutions Ltd"
          required
        />
      </Field>
      <div className="flex flex-wrap gap-3">
        <Button type="submit" name="intent" value="check" variant="outline" disabled={pending}>
          Check availability
        </Button>
        <Button type="submit" name="intent" value="continue" disabled={pending}>
          {pending ? "Checking…" : "Save & continue"}
        </Button>
      </div>
    </form>
  );
}

// --- Step 1: registered office -------------------------------------------

export function OfficeStepForm({
  formationId,
  line1,
  line2,
  city,
  postcode,
}: {
  formationId: string;
  line1: string;
  line2: string;
  city: string;
  postcode: string;
}) {
  const [state, action, pending] = useActionState(saveOfficeStep, emptyState);
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="formationId" value={formationId} />
      <ErrorBanner message={state.error} />
      <Field label="Address line 1" htmlFor="line1" error={state.fieldErrors?.line1}>
        <Input id="line1" name="line1" defaultValue={line1} placeholder="123 Example Street" required />
      </Field>
      <Field label="Address line 2 (optional)" htmlFor="line2" error={state.fieldErrors?.line2}>
        <Input id="line2" name="line2" defaultValue={line2} placeholder="Suite 4" />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Town / city" htmlFor="city" error={state.fieldErrors?.city}>
          <Input id="city" name="city" defaultValue={city} placeholder="Manchester" required />
        </Field>
        <Field label="Postcode" htmlFor="postcode" error={state.fieldErrors?.postcode}>
          <Input id="postcode" name="postcode" defaultValue={postcode} placeholder="M1 2AB" required />
        </Field>
      </div>
      <Button type="submit" disabled={pending}>
        {pending ? "Saving…" : "Save & continue"}
      </Button>
    </form>
  );
}

// --- Step 2: director -----------------------------------------------------

export function DirectorStepForm({
  formationId,
  director,
}: {
  formationId: string;
  director: {
    fullName: string;
    dateOfBirth: string;
    nationality: string;
    occupation: string;
    addressLine1: string;
    addressLine2: string;
    city: string;
    postcode: string;
  };
}) {
  const [state, action, pending] = useActionState(saveDirectorStep, emptyState);
  const fe = state.fieldErrors ?? {};
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="formationId" value={formationId} />
      <ErrorBanner message={state.error} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Full name" htmlFor="fullName" error={fe.fullName}>
          <Input id="fullName" name="fullName" defaultValue={director.fullName} required />
        </Field>
        <Field label="Date of birth" htmlFor="dateOfBirth" error={fe.dateOfBirth}>
          <Input id="dateOfBirth" name="dateOfBirth" type="date" defaultValue={director.dateOfBirth} required />
        </Field>
        <Field label="Nationality" htmlFor="nationality" error={fe.nationality}>
          <Input id="nationality" name="nationality" defaultValue={director.nationality || "British"} required />
        </Field>
        <Field label="Occupation" htmlFor="occupation" error={fe.occupation}>
          <Input id="occupation" name="occupation" defaultValue={director.occupation} placeholder="Consultant" required />
        </Field>
      </div>
      <Field label="Address line 1" htmlFor="addressLine1" error={fe.addressLine1}>
        <Input id="addressLine1" name="addressLine1" defaultValue={director.addressLine1} required />
      </Field>
      <Field label="Address line 2 (optional)" htmlFor="addressLine2" error={fe.addressLine2}>
        <Input id="addressLine2" name="addressLine2" defaultValue={director.addressLine2} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Town / city" htmlFor="dCity" error={fe.city}>
          <Input id="dCity" name="city" defaultValue={director.city} required />
        </Field>
        <Field label="Postcode" htmlFor="dPostcode" error={fe.postcode}>
          <Input id="dPostcode" name="postcode" defaultValue={director.postcode} required />
        </Field>
      </div>
      <Button type="submit" disabled={pending}>
        {pending ? "Saving…" : "Save & continue"}
      </Button>
    </form>
  );
}

// --- Step 3: shares -------------------------------------------------------

export function SharesStepForm({
  formationId,
  shareholderName,
  numberOfShares,
  nominalValue,
}: {
  formationId: string;
  shareholderName: string;
  numberOfShares: number;
  nominalValue: string;
}) {
  const [state, action, pending] = useActionState(saveSharesStep, emptyState);
  const fe = state.fieldErrors ?? {};
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="formationId" value={formationId} />
      <ErrorBanner message={state.error} />
      <Field label="Shareholder name" htmlFor="shareholderName" error={fe.shareholderName} hint="Often the same as the director.">
        <Input id="shareholderName" name="shareholderName" defaultValue={shareholderName} required />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Number of shares" htmlFor="numberOfShares" error={fe.numberOfShares}>
          <Input
            id="numberOfShares"
            name="numberOfShares"
            type="number"
            min={1}
            defaultValue={numberOfShares || 100}
            required
          />
        </Field>
        <Field label="Nominal value per share (£)" htmlFor="nominalValue" error={fe.nominalValue} hint="Usually £1.00 each.">
          <Input id="nominalValue" name="nominalValue" defaultValue={nominalValue || "1.00"} placeholder="1.00" required />
        </Field>
      </div>
      <Button type="submit" disabled={pending}>
        {pending ? "Saving…" : "Save & continue"}
      </Button>
    </form>
  );
}

// --- Step 4: activities (SIC) --------------------------------------------

export function ActivitiesStepForm({
  formationId,
  options,
  selected,
}: {
  formationId: string;
  options: { code: string; label: string }[];
  selected: string[];
}) {
  const [state, action, pending] = useActionState(saveActivitiesStep, emptyState);
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="formationId" value={formationId} />
      <ErrorBanner message={state.error} />
      <p className="text-sm text-slate-500">Choose 1–4 codes that best describe what your company does.</p>
      <div className="grid gap-2 sm:grid-cols-2">
        {options.map((o) => (
          <label
            key={o.code}
            className="flex cursor-pointer items-start gap-3 rounded-lg border border-slate-200 p-3 text-sm hover:bg-slate-50"
          >
            <input
              type="checkbox"
              name="sic"
              value={o.code}
              defaultChecked={selected.includes(o.code)}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-400"
            />
            <span>
              <span className="font-medium text-slate-900">{o.code}</span>
              <span className="block text-slate-500">{o.label}</span>
            </span>
          </label>
        ))}
      </div>
      <Button type="submit" disabled={pending}>
        {pending ? "Saving…" : "Save & continue"}
      </Button>
    </form>
  );
}

// --- Step 5: review & submit ---------------------------------------------

export function SubmitForm({ formationId, disabled }: { formationId: string; disabled?: boolean }) {
  const [state, action, pending] = useActionState(submitFormationAction, emptyState);
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="formationId" value={formationId} />
      <ErrorBanner message={state.error} />
      <Button type="submit" size="lg" disabled={pending || disabled}>
        {pending ? "Submitting…" : "Submit incorporation"}
      </Button>
      <p className="text-xs text-slate-400">
        Demo only — this simulates a Companies House submission and won&apos;t actually register a company.
      </p>
    </form>
  );
}
