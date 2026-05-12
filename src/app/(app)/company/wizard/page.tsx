import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { Check } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/page-header";
import { SIC_CODES, sicLabel } from "@/lib/companies-house";
import { STEP, WIZARD_STEPS, parseDirectors, parseShareholders } from "@/lib/company-wizard";
import { idDocumentLabel, kycStatusLabel, parseKycData } from "@/lib/kyc";
import { cn, formatMoney } from "@/lib/utils";
import {
  NameStepForm,
  OfficeStepForm,
  DirectorStepForm,
  SharesStepForm,
  ActivitiesStepForm,
  IdentityStepForm,
  SubmitForm,
} from "./step-forms";

export const metadata: Metadata = { title: "Company formation wizard" };

export default async function WizardPage({
  searchParams,
}: {
  searchParams: Promise<{ id?: string; step?: string; checked?: string }>;
}) {
  const user = await requireUser();
  const { id, step: stepParam, checked } = await searchParams;

  if (!id) redirect("/company");
  const formation = await prisma.companyFormation.findUnique({ where: { id } });
  if (!formation || formation.userId !== user.id) redirect("/company");
  if (formation.status !== "draft") redirect(`/company/${formation.id}`);

  const requested = Number.parseInt(stepParam ?? "0", 10);
  const step = Math.max(0, Math.min(Number.isFinite(requested) ? requested : 0, formation.currentStep));

  const directors = parseDirectors(formation.directors);
  const shareholders = parseShareholders(formation.shareholders);
  const selectedSic = formation.sicCodes ? formation.sicCodes.split(",").filter(Boolean) : [];
  const kyc = parseKycData(formation.kycData);
  const director = directors[0] ?? {
    fullName: user.name ?? "",
    dateOfBirth: "",
    nationality: "British",
    occupation: "",
    addressLine1: "",
    addressLine2: "",
    city: "",
    postcode: "",
  };
  const nominalValuePence =
    formation.shareCapital && shareholders[0]?.shares
      ? Math.round(formation.shareCapital / shareholders[0].shares)
      : 100;

  return (
    <div>
      <PageHeader
        title="Form your limited company"
        description="Step by step — your progress is saved automatically."
        actions={
          <Link href="/company" className="text-sm text-slate-500 hover:text-slate-900">
            ← Back to company
          </Link>
        }
      />

      <div className="grid gap-6 lg:grid-cols-[220px_1fr]">
        {/* Step nav */}
        <ol className="space-y-1">
          {WIZARD_STEPS.map((s, i) => {
            const reachable = i <= formation.currentStep;
            const done = i < formation.currentStep;
            const active = i === step;
            const inner = (
              <span
                className={cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2 text-sm",
                  active
                    ? "bg-brand-50 font-medium text-brand-700"
                    : reachable
                      ? "text-slate-600 hover:bg-slate-100"
                      : "text-slate-400",
                )}
              >
                <span
                  className={cn(
                    "grid h-5 w-5 shrink-0 place-items-center rounded-full text-[11px] font-semibold",
                    done
                      ? "bg-green-600 text-white"
                      : active
                        ? "bg-brand-600 text-white"
                        : "bg-slate-200 text-slate-600",
                  )}
                >
                  {done ? <Check className="h-3 w-3" /> : i + 1}
                </span>
                {s.title}
              </span>
            );
            return (
              <li key={s.key}>
                {reachable ? (
                  <Link href={`/company/wizard?id=${formation.id}&step=${i}`}>{inner}</Link>
                ) : (
                  inner
                )}
              </li>
            );
          })}
        </ol>

        {/* Step body */}
        <Card>
          <CardHeader>
            <CardTitle>
              Step {step + 1} of {WIZARD_STEPS.length} · {WIZARD_STEPS[step].title}
            </CardTitle>
            <CardDescription>{WIZARD_STEPS[step].blurb}</CardDescription>
          </CardHeader>
          <CardContent>
            {step === STEP.name && (
              <NameStepForm
                formationId={formation.id}
                proposedName={formation.proposedName}
                nameAvailable={formation.nameAvailable}
                checked={checked === "1"}
              />
            )}
            {step === STEP.office && (
              <OfficeStepForm
                formationId={formation.id}
                line1={formation.registeredOfficeLine1 ?? ""}
                line2={formation.registeredOfficeLine2 ?? ""}
                city={formation.registeredOfficeCity ?? ""}
                postcode={formation.registeredOfficePostcode ?? ""}
              />
            )}
            {step === STEP.director && (
              <DirectorStepForm formationId={formation.id} director={director} />
            )}
            {step === STEP.shares && (
              <SharesStepForm
                formationId={formation.id}
                shareholderName={shareholders[0]?.fullName ?? director.fullName}
                numberOfShares={shareholders[0]?.shares ?? 0}
                nominalValue={(nominalValuePence / 100).toFixed(2)}
              />
            )}
            {step === STEP.activities && (
              <ActivitiesStepForm formationId={formation.id} options={SIC_CODES} selected={selectedSic} />
            )}
            {step === STEP.identity && (
              <IdentityStepForm
                formationId={formation.id}
                applicantName={kyc?.applicantName ?? director.fullName}
                documentType={kyc?.documentType ?? ""}
                documentNumber={kyc?.documentNumber ?? ""}
                documentExpiry={kyc?.documentExpiry ?? ""}
                hasDocument={Boolean(kyc?.documentKey)}
                documentFileName={kyc?.documentFileName ?? ""}
                alreadyVerified={formation.kycStatus === "verified"}
              />
            )}
            {step === STEP.review && (
              <ReviewStep
                formationId={formation.id}
                formation={{
                  proposedName: formation.proposedName,
                  office: [
                    formation.registeredOfficeLine1,
                    formation.registeredOfficeLine2,
                    formation.registeredOfficeCity,
                    formation.registeredOfficePostcode,
                  ]
                    .filter(Boolean)
                    .join(", "),
                  director: directors[0],
                  shareholders,
                  shareCapital: formation.shareCapital ?? 0,
                  sicCodes: selectedSic,
                  kycStatus: formation.kycStatus,
                  kyc,
                }}
              />
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function ReviewStep({
  formation,
  formationId,
}: {
  formationId: string;
  formation: {
    proposedName: string;
    office: string;
    director?: { fullName: string; occupation: string; nationality: string };
    shareholders: { fullName: string; shares: number }[];
    shareCapital: number;
    sicCodes: string[];
    kycStatus: string;
    kyc: ReturnType<typeof parseKycData>;
  };
}) {
  const kycOk = ["verified", "submitted"].includes(formation.kycStatus);
  const complete =
    Boolean(formation.proposedName) &&
    Boolean(formation.office) &&
    Boolean(formation.director) &&
    formation.shareCapital > 0 &&
    formation.sicCodes.length > 0 &&
    kycOk;

  const identityValue = formation.kyc
    ? `${kycStatusLabel(formation.kycStatus)} · ${formation.kyc.applicantName} · ${idDocumentLabel(formation.kyc.documentType)}${formation.kyc.providerReference ? ` · ${formation.kyc.providerReference}` : ""}`
    : "Not done";

  const rows: { label: string; value: React.ReactNode }[] = [
    { label: "Company name", value: formation.proposedName || "—" },
    { label: "Type", value: "Private company limited by shares" },
    { label: "Registered office", value: formation.office || "—" },
    {
      label: "Director",
      value: formation.director
        ? `${formation.director.fullName} · ${formation.director.occupation} · ${formation.director.nationality}`
        : "—",
    },
    {
      label: "Shareholders",
      value:
        formation.shareholders.length > 0
          ? formation.shareholders.map((s) => `${s.fullName} (${s.shares} shares)`).join(", ")
          : "—",
    },
    { label: "Share capital", value: formatMoney(formation.shareCapital) },
    {
      label: "Business activities",
      value:
        formation.sicCodes.length > 0
          ? formation.sicCodes.map((c) => `${c} — ${sicLabel(c)}`).join("; ")
          : "—",
    },
    {
      label: "Identity check",
      value: (
        <span className="flex flex-wrap items-center gap-2">
          <span>{identityValue}</span>
          {formation.kyc?.documentKey && (
            <a
              href={`/api/kyc-documents/${formationId}`}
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
    <div className="space-y-6">
      <dl className="divide-y divide-slate-100 rounded-lg border border-slate-200">
        {rows.map((r) => (
          <div key={r.label} className="grid grid-cols-1 gap-1 px-4 py-3 sm:grid-cols-[180px_1fr]">
            <dt className="text-sm font-medium text-slate-500">{r.label}</dt>
            <dd className="text-sm text-slate-900">{r.value}</dd>
          </div>
        ))}
      </dl>
      {!complete && (
        <Badge tone="amber">
          {kycOk
            ? "Some details are still missing — go back and complete each step."
            : "Identity verification is required before you can submit — complete the previous step."}
        </Badge>
      )}
      <SubmitForm formationId={formationId} disabled={!complete} />
    </div>
  );
}
