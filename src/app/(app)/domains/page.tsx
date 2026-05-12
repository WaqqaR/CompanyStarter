import type { Metadata } from "next";
import { Globe, Search, CheckCircle2, Trash2 } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { searchDomains, toSld } from "@/lib/domains";
import { formatMoney, formatDate } from "@/lib/utils";
import { searchAction, purchaseDomainAction, releaseDomainAction } from "./actions";

export const metadata: Metadata = { title: "Domains" };

const ERROR_MESSAGES: Record<string, string> = {
  invalid: "That domain didn't look right — try another search.",
  owned: "You've already registered that domain.",
  failed: "The registrar couldn't complete that registration. Please try again.",
};

export default async function DomainsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; registered?: string; error?: string }>;
}) {
  const user = await requireUser();
  const { q, registered, error } = await searchParams;

  const [owned, formation] = await Promise.all([
    prisma.domainPurchase.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" } }),
    prisma.companyFormation.findFirst({ where: { userId: user.id }, orderBy: { updatedAt: "desc" } }),
  ]);

  const suggestion = formation?.proposedName ? toSld(formation.proposedName) : "";
  const query = (q ?? "").trim();
  const { sld, results } = query ? searchDomains(query) : { sld: "", results: [] };

  return (
    <div>
      <PageHeader
        title="Domains"
        description="Search for a domain and register it for your company."
      />

      {registered && (
        <div className="mb-6 flex items-start gap-3 rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" />
          <p>
            <span className="font-medium">{registered}</span> is now registered to your account.
          </p>
        </div>
      )}
      {error && ERROR_MESSAGES[error] && (
        <div className="mb-6 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          {ERROR_MESSAGES[error]}
        </div>
      )}

      {/* Search */}
      <Card>
        <CardContent className="p-5">
          <form action={searchAction} className="flex flex-col gap-3 sm:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input
                name="q"
                defaultValue={query}
                placeholder={suggestion ? `e.g. ${suggestion}` : "Search a name, e.g. brightpath"}
                className="pl-9"
                autoFocus={!query}
                required
              />
            </div>
            <Button type="submit" size="md">
              Search domains
            </Button>
          </form>
          {!query && suggestion && (
            <p className="mt-3 text-sm text-slate-500">
              Looking for a domain for <span className="font-medium text-slate-700">{formation?.proposedName}</span>?{" "}
              <a href={`/domains?q=${encodeURIComponent(suggestion)}`} className="text-brand-600 hover:underline">
                Search “{suggestion}”
              </a>
            </p>
          )}
        </CardContent>
      </Card>

      {/* Results */}
      {query && (
        <div className="mt-6">
          <h2 className="mb-3 text-sm font-medium text-slate-500">
            {results.length > 0 ? (
              <>Results for <span className="text-slate-900">“{sld}”</span></>
            ) : (
              <>No valid name found in “{query}” — try letters and numbers only.</>
            )}
          </h2>
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            {results.map((r, i) => (
              <div
                key={r.domain}
                className={`flex flex-wrap items-center gap-3 px-4 py-3 ${i > 0 ? "border-t border-slate-100" : ""}`}
              >
                <Globe className="h-4 w-4 shrink-0 text-slate-400" />
                <span className="font-medium text-slate-900">{r.domain}</span>
                {r.available ? (
                  <Badge tone="green">Available</Badge>
                ) : (
                  <Badge tone="neutral">Taken</Badge>
                )}
                {r.premium && <Badge tone="amber">Premium</Badge>}
                <span className="ml-auto text-sm text-slate-500">
                  {r.available ? `${formatMoney(r.pricePence)}/yr` : "—"}
                </span>
                {r.available ? (
                  <form action={purchaseDomainAction}>
                    <input type="hidden" name="domain" value={r.domain} />
                    <input type="hidden" name="tld" value={r.tld} />
                    <input type="hidden" name="years" value="1" />
                    <input type="hidden" name="premium" value={r.premium ? "1" : "0"} />
                    <Button type="submit" size="sm">
                      Register
                    </Button>
                  </form>
                ) : (
                  <Button size="sm" variant="outline" disabled>
                    Unavailable
                  </Button>
                )}
              </div>
            ))}
          </div>
          <p className="mt-2 text-xs text-slate-400">
            Availability and pricing are simulated. Connect a registrar API to make these real.
          </p>
        </div>
      )}

      {/* Owned domains */}
      <div className="mt-8">
        <CardTitle className="mb-3 text-base">Your domains</CardTitle>
        {owned.length === 0 ? (
          <Card>
            <CardContent className="p-8 text-center text-sm text-slate-500">
              You haven&apos;t registered any domains yet. Search above to get started.
            </CardContent>
          </Card>
        ) : (
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            {owned.map((d, i) => (
              <div
                key={d.id}
                className={`flex flex-wrap items-center gap-3 px-4 py-3 ${i > 0 ? "border-t border-slate-100" : ""}`}
              >
                <Globe className="h-4 w-4 shrink-0 text-brand-600" />
                <span className="font-medium text-slate-900">{d.domain}</span>
                <Badge tone="green">{d.status}</Badge>
                <span className="text-sm text-slate-500">
                  {d.years} yr{d.years > 1 ? "s" : ""} · {formatMoney(d.pricePence)}
                </span>
                <span className="ml-auto text-xs text-slate-400">
                  Registered {formatDate(d.createdAt)}
                </span>
                <form action={releaseDomainAction}>
                  <input type="hidden" name="id" value={d.id} />
                  <button
                    type="submit"
                    title="Release domain"
                    className="grid h-8 w-8 place-items-center rounded-md text-slate-400 hover:bg-red-50 hover:text-red-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </form>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
