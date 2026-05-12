import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { ChevronLeft, FileText, CheckCircle2 } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { sicLabel } from "@/lib/companies-house";
import { parseDirectors, parseShareholders, WIZARD_STEPS } from "@/lib/company-wizard";
import { idDocumentLabel, kycStatusLabel, parseKycData } from "@/lib/kyc";
import { formatMoney } from "@/lib/utils";
import { deleteFormationAction } from "../actions";

export const metadata: Metadata = { title: "Company" };

export default async function FormationDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ submitted?: string }>;
}) {
  const user = await requireUser();
  const { id } = await params;
  const { submitted } = await searchParams;

  const formation = await prisma.companyFormation.findUnique({ where: { id } });
  if (!formation || formation.userId !== user.id) redirect("/company");

  // Drafts belong in the wizard.
  if (formation.status === "draft") {
    redirect(`/company/wizard?id=${formation.id}&step=${Math.min(formation.currentStep, WIZARD_STEPS.length - 1)}`);
  }

  const directors = parseDirectors(formation.directors);
  const shareholders = parseShareholders(formation.shareholders);
  const sic = formation.sicCodes ? formation.sicCodes.split(",").filter(Boolean) : [];
  const kyc = parseKycData(formation.kycData);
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
    { label: "Type", value: "Private company limited by shares" },
    {
      label: "Status",
      value: formation.status === "submitted" ? "Incorporation submitted" : "Registered",
    },
    { label: "Registered office", value: office || "—" },
    { label: "Directors", value: directors.length ? directors.map((d) => d.fullName).join(", ") : "—" },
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
    {
      label: "Identity check",
      value: (
        <span className="flex flex-wrap items-center gap-2">
          <span>
            {kycStatusLabel(formation.kycStatus)}
            {kyc ? ` · ${kyc.applicantName} · ${idDocumentLabel(kyc.documentType)}` : ""}
            {kyc?.providerReference ? ` · ${kyc.providerReference}` : ""}
          </span>
          {kyc?.documentKey && (
            <a
              href={`/api/kyc-documents/${formation.id}`}
              target="_blank"
              rel="noreferrer"
              className="text-brand-600 hover:underline"
            >
              view document
            </a>
          )}
        </span>
      ),
    },
  ];

  return (
    <div>
      <div className="mb-4">
        <Link
          href="/company"
          className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-900"
        >
          <ChevronLeft className="h-4 w-4" /> All companies
        </Link>
      </div>

      {submitted === "1" && (
        <div className="mb-6 flex items-start gap-3 rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" />
          <div>
            <p className="font-medium">Incorporation submitted</p>
            <p>We&apos;ve recorded your submission. In a live deployment Companies House would confirm registration shortly.</p>
          </div>
        </div>
      )}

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

      <div className="mt-6 flex items-center gap-3">
        <Link href="/company">
          <Button variant="outline" size="sm">Back to companies</Button>
        </Link>
        <form action={deleteFormationAction}>
          <input type="hidden" name="formationId" value={formation.id} />
          <button
            type="submit"
            className="text-xs text-slate-400 underline-offset-2 hover:text-red-600 hover:underline"
          >
            Remove this record
          </button>
        </form>
      </div>
    </div>
  );
}
