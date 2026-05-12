import Link from "next/link";
import type { Metadata } from "next";
import { ArrowRight } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { MODULES } from "@/lib/modules";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatMoney } from "@/lib/utils";

export const metadata: Metadata = { title: "Dashboard" };

export default async function DashboardPage() {
  const user = await requireUser();

  const [formationCount, draftCount, domainCount, conversationCount, expenseAgg, expenseCount] =
    await Promise.all([
      prisma.companyFormation.count({ where: { userId: user.id } }),
      prisma.companyFormation.count({ where: { userId: user.id, status: "draft" } }),
      prisma.domainPurchase.count({ where: { userId: user.id } }),
      prisma.conversation.count({ where: { userId: user.id } }),
      prisma.expense.aggregate({ where: { userId: user.id }, _sum: { amountPence: true } }),
      prisma.expense.count({ where: { userId: user.id } }),
    ]);

  const submittedCount = formationCount - draftCount;
  const companyLabel =
    formationCount === 0
      ? "Not started"
      : draftCount > 0 && submittedCount === 0
        ? `${draftCount} draft${draftCount > 1 ? "s" : ""}`
        : draftCount > 0
          ? `${submittedCount} submitted · ${draftCount} draft${draftCount > 1 ? "s" : ""}`
          : `${submittedCount} compan${submittedCount > 1 ? "ies" : "y"}`;

  const stats: Record<string, { label: string; tone?: "neutral" | "brand" | "green" | "amber" }> = {
    company: {
      label: companyLabel,
      tone: formationCount === 0 ? "neutral" : submittedCount > 0 ? "green" : "amber",
    },
    domains: {
      label: domainCount === 0 ? "No domains yet" : `${domainCount} registered`,
      tone: domainCount === 0 ? "neutral" : "brand",
    },
    assistant: {
      label: conversationCount === 0 ? "Ask your first question" : `${conversationCount} conversations`,
      tone: conversationCount === 0 ? "neutral" : "brand",
    },
    expenses: {
      label:
        expenseCount === 0
          ? "No expenses yet"
          : `${expenseCount} · ${formatMoney(expenseAgg._sum.amountPence ?? 0)}`,
      tone: expenseCount === 0 ? "neutral" : "brand",
    },
  };

  return (
    <div>
      <PageHeader
        title={`Welcome${user.name ? `, ${user.name.split(" ")[0]}` : ""}`}
        description="Your company toolkit, all in one place. Pick up where you left off."
      />

      <div className="grid gap-5 sm:grid-cols-2">
        {MODULES.map((m) => {
          const Icon = m.icon;
          const s = stats[m.key];
          return (
            <Link key={m.key} href={m.href} className="group">
              <Card className="h-full transition-shadow group-hover:shadow-md">
                <CardContent className="flex h-full flex-col gap-4 p-6">
                  <div className="flex items-start justify-between">
                    <span className="grid h-11 w-11 place-items-center rounded-lg bg-brand-50 text-brand-600">
                      <Icon className="h-5 w-5" />
                    </span>
                    {s && <Badge tone={s.tone ?? "neutral"}>{s.label}</Badge>}
                  </div>
                  <div className="flex-1">
                    <h3 className="text-base font-semibold text-slate-900">{m.title}</h3>
                    <p className="mt-1 text-sm text-slate-500">{m.description}</p>
                  </div>
                  <span className="inline-flex items-center gap-1 text-sm font-medium text-brand-600">
                    Open <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                  </span>
                </CardContent>
              </Card>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
