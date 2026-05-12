import Link from "next/link";
import type { Metadata } from "next";
import { Building2, CheckCircle2, FileText } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { sicLabel } from "@/lib/companies-house";
import { WIZARD_STEPS, parseDirectors, parseShareholders } from "@/lib/company-wizard";
import { formatMoney } from "@/lib/utils";
import { startFormationAction, deleteFormationAction } from "./actions";

export const metadata: Metadata = { title: "Company formation" };

export default async function CompanyPage({
  searchParams,
}: {
  searchParams: Promise<{ submitted?: string }>;
}) {
  const user = await requireUser();
  const { submitted } = await searchParams;

  const formation = await prisma.companyFormation.findFirst({
    where: { userId: user.id },
    orderBy: { updatedAt: "desc" },
  });

  return (
    <div>
      <PageHeader
        title="Company formation"
        description="Register a UK private limited company — guided, step by step."
      />

      {submitted === "1" && (
        <div className="mb-6 flex items-start gap-3 rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" />
          <div>
            <p className="font-medium">Incorporation submitted</p>
            <p>We&apos;ve recorded your submission. In a live deployment Companies House would confirm registration shortly.</p>
          </div>
        </div>
      )}

      {!formation && <StartCard />}

      {formation?.status === "draft" && <DraftCard formation={formation} />}

      {formation && formation.status !== "draft" && <RegisteredCard formation={formation} />}

      {formation && (
        <div className="mt-6">
          <form action={deleteFormationAction}>
            <input type="hidden" name="formationId" value={formation.id} />
            <button
              type="submit"
              className="text-xs text-slate-400 underline-offset-2 hover:text-red-600 hover:underline"
            >
              Discard this {formation.status === "draft" ? "draft" : "record"} and start over
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

function StartCard() {
  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-3">
          <span className="grid h-11 w-11 place-items-center rounded-lg bg-brand-50 text-brand-600">
            <Building2 className="h-5 w-5" />
          </span>
          <div>
            <CardTitle>Start your company formation</CardTitle>
            <CardDescription>Takes about 5 minutes — you can come back any time.</CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <ol className="mb-6 grid gap-3 sm:grid-cols-2">
          {WIZARD_STEPS.map((s, i) => (
            <li key={s.key} className="flex items-start gap-3 text-sm">
              <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-slate-100 text-xs font-semibold text-slate-600">
                {i + 1}
              </span>
              <span>
                <span className="font-medium text-slate-900">{s.title}</span>
                <span className="block text-slate-500">{s.blurb}</span>
              </span>
            </li>
          ))}
        </ol>
        <form action={startFormationAction}>
          <Button type="submit" size="lg">
            Start formation
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

function DraftCard({
  formation,
}: {
  formation: { id: string; proposedName: string; currentStep: number; nameAvailable: boolean | null };
}) {
  const total = WIZARD_STEPS.length;
  const done = Math.min(formation.currentStep, total);
  const pct = Math.round((done / total) * 100);
  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <CardTitle>{formation.proposedName || "Untitled company"}</CardTitle>
            <CardDescription>Draft formation — pick up where you left off.</CardDescription>
          </div>
          <Badge tone="amber">In progress</Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-5">
        <div>
          <div className="mb-1.5 flex justify-between text-xs text-slate-500">
            <span>Progress</span>
            <span>
              {done}/{total} steps
            </span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-slate-100">
            <div className="h-full rounded-full bg-brand-600" style={{ width: `${pct}%` }} />
          </div>
        </div>
        <div className="flex flex-wrap gap-2 text-xs text-slate-500">
          <span>Next: {WIZARD_STEPS[Math.min(formation.currentStep, total - 1)].title}</span>
        </div>
        <Link href={`/company/wizard?id=${formation.id}&step=${Math.min(formation.currentStep, total - 1)}`}>
          <Button size="lg">Continue formation</Button>
        </Link>
      </CardContent>
    </Card>
  );
}

function RegisteredCard({
  formation,
}: {
  formation: {
    id: string;
    proposedName: string;
    status: string;
    companyNumber: string | null;
    registeredOfficeLine1: string | null;
    registeredOfficeLine2: string | null;
    registeredOfficeCity: string | null;
    registeredOfficePostcode: string | null;
    sicCodes: string;
    shareCapital: number | null;
    directors: unknown;
    shareholders: unknown;
    createdAt: Date;
  };
}) {
  const directors = parseDirectors(formation.directors);
  const shareholders = parseShareholders(formation.shareholders);
  const sic = formation.sicCodes ? formation.sicCodes.split(",").filter(Boolean) : [];
  const office = [
    formation.registeredOfficeLine1,
    formation.registeredOfficeLine2,
    formation.registeredOfficeCity,
    formation.registeredOfficePostcode,
  ]
    .filter(Boolean)
    .join(", ");

  const rows: { label: string; value: React.ReactNode }[] = [
    { label: "Company name", value: formation.proposedName },
    { label: "Company number", value: formation.companyNumber ?? "Pending" },
    { label: "Status", value: formation.status === "submitted" ? "Incorporation submitted" : "Registered" },
    { label: "Registered office", value: office || "—" },
    {
      label: "Directors",
      value: directors.length ? directors.map((d) => d.fullName).join(", ") : "—",
    },
    {
      label: "Shareholders",
      value: shareholders.length
        ? shareholders.map((s) => `${s.fullName} (${s.shares} shares)`).join(", ")
        : "—",
    },
    { label: "Share capital", value: formatMoney(formation.shareCapital ?? 0) },
    {
      label: "Business activities",
      value: sic.length ? sic.map((c) => `${c} — ${sicLabel(c)}`).join("; ") : "—",
    },
  ];

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="grid h-11 w-11 place-items-center rounded-lg bg-green-100 text-green-700">
              <FileText className="h-5 w-5" />
            </span>
            <div>
              <CardTitle>{formation.proposedName}</CardTitle>
              <CardDescription>
                {formation.companyNumber ? `Company no. ${formation.companyNumber}` : "Company details"}
              </CardDescription>
            </div>
          </div>
          <Badge tone="green">{formation.status === "submitted" ? "Submitted" : "Registered"}</Badge>
        </div>
      </CardHeader>
      <CardContent>
        <dl className="divide-y divide-slate-100 rounded-lg border border-slate-200">
          {rows.map((r) => (
            <div key={r.label} className="grid grid-cols-1 gap-1 px-4 py-3 sm:grid-cols-[180px_1fr]">
              <dt className="text-sm font-medium text-slate-500">{r.label}</dt>
              <dd className="text-sm text-slate-900">{r.value}</dd>
            </div>
          ))}
        </dl>
      </CardContent>
    </Card>
  );
}
