import Link from "next/link";
import type { Metadata } from "next";
import { Building2, FileText, Plus, ChevronRight } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { WIZARD_STEPS } from "@/lib/company-wizard";
import { formatDate } from "@/lib/utils";
import { startFormationAction, deleteFormationAction } from "./actions";

export const metadata: Metadata = { title: "Company formation" };

export default async function CompanyPage() {
  const user = await requireUser();
  const formations = await prisma.companyFormation.findMany({
    where: { userId: user.id },
    orderBy: { updatedAt: "desc" },
  });

  return (
    <div>
      <PageHeader
        title="Company formation"
        description="Register UK private limited companies — guided, step by step."
        actions={
          formations.length > 0 ? (
            <form action={startFormationAction}>
              <Button type="submit">
                <Plus className="h-4 w-4" />
                Start a new company
              </Button>
            </form>
          ) : undefined
        }
      />

      {formations.length === 0 ? (
        <StartCard />
      ) : (
        <div className="space-y-3">
          {formations.map((f) => (
            <FormationRow key={f.id} formation={f} />
          ))}
        </div>
      )}
    </div>
  );
}

function FormationRow({
  formation,
}: {
  formation: {
    id: string;
    proposedName: string;
    status: string;
    companyNumber: string | null;
    currentStep: number;
    updatedAt: Date;
  };
}) {
  const isDraft = formation.status === "draft";
  const total = WIZARD_STEPS.length;
  const done = Math.min(formation.currentStep, total);
  const pct = Math.round((done / total) * 100);
  const href = isDraft
    ? `/company/wizard?id=${formation.id}&step=${Math.min(formation.currentStep, total - 1)}`
    : `/company/${formation.id}`;

  return (
    <Card className="transition-shadow hover:shadow-md">
      <CardContent className="flex flex-wrap items-center gap-4 p-5">
        <span
          className={`grid h-11 w-11 shrink-0 place-items-center rounded-lg ${
            isDraft ? "bg-amber-50 text-amber-700" : "bg-green-100 text-green-700"
          }`}
        >
          {isDraft ? <Building2 className="h-5 w-5" /> : <FileText className="h-5 w-5" />}
        </span>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <Link href={href} className="font-semibold text-slate-900 hover:underline">
              {formation.proposedName || "Untitled company"}
            </Link>
            {isDraft ? (
              <Badge tone="amber">Draft</Badge>
            ) : (
              <Badge tone="green">{formation.status === "submitted" ? "Submitted" : "Registered"}</Badge>
            )}
            {formation.companyNumber && (
              <span className="text-xs text-slate-400">No. {formation.companyNumber}</span>
            )}
          </div>
          {isDraft ? (
            <div className="mt-2 max-w-xs">
              <div className="mb-1 flex justify-between text-xs text-slate-500">
                <span>{WIZARD_STEPS[Math.min(formation.currentStep, total - 1)].title}</span>
                <span>
                  {done}/{total}
                </span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
                <div className="h-full rounded-full bg-brand-600" style={{ width: `${pct}%` }} />
              </div>
            </div>
          ) : (
            <p className="mt-0.5 text-xs text-slate-400">Updated {formatDate(formation.updatedAt)}</p>
          )}
        </div>

        <div className="flex items-center gap-2">
          <Link href={href}>
            <Button size="sm" variant={isDraft ? "primary" : "outline"}>
              {isDraft ? "Continue" : "View"}
              <ChevronRight className="h-4 w-4" />
            </Button>
          </Link>
          <form action={deleteFormationAction}>
            <input type="hidden" name="formationId" value={formation.id} />
            <button
              type="submit"
              title="Discard"
              className="rounded-md px-2 py-1 text-xs text-slate-400 hover:text-red-600"
            >
              Discard
            </button>
          </form>
        </div>
      </CardContent>
    </Card>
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
            <CardTitle>Start your first company formation</CardTitle>
            <CardDescription>Takes about 5 minutes — you can come back any time, and you can run several.</CardDescription>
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
