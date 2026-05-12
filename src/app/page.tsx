import { ArrowRight, Check } from "lucide-react";
import { Logo } from "@/components/brand";
import { ButtonLink } from "@/components/ui/button";
import { MODULES } from "@/lib/modules";
import { currentUser } from "@/lib/auth";

const STEPS = [
  {
    title: "Form your company",
    body: "Run a name check, set your registered office and directors, and submit your incorporation — all from one wizard.",
  },
  {
    title: "Get online",
    body: "Search and register a domain that matches your new company name in the same sitting.",
  },
  {
    title: "Stay compliant & organised",
    body: "Ask the assistant about Companies House and HMRC obligations, and let expense capture handle the paperwork.",
  },
];

export default async function HomePage() {
  const user = await currentUser();

  return (
    <div className="flex min-h-screen flex-col">
      {/* Nav */}
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/80 backdrop-blur">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between px-6 py-4">
          <Logo />
          <nav className="flex items-center gap-2">
            {user ? (
              <ButtonLink href="/dashboard" size="sm">
                Go to dashboard
              </ButtonLink>
            ) : (
              <>
                <ButtonLink href="/login" variant="ghost" size="sm">
                  Sign in
                </ButtonLink>
                <ButtonLink href="/register" size="sm">
                  Get started
                </ButtonLink>
              </>
            )}
          </nav>
        </div>
      </header>

      {/* Hero */}
      <section className="mx-auto w-full max-w-6xl px-6 pb-16 pt-16 sm:pt-24">
        <div className="max-w-3xl">
          <span className="inline-flex items-center rounded-full bg-brand-50 px-3 py-1 text-xs font-medium text-brand-700">
            For UK independent contractors &amp; small companies
          </span>
          <h1 className="mt-5 text-4xl font-semibold tracking-tight text-slate-900 sm:text-5xl">
            Start and run your company — without the busywork.
          </h1>
          <p className="mt-5 text-lg text-slate-600">
            CompanyStarter brings company formation, domains, a Companies House &amp; HMRC
            assistant, and automatic expense capture into one place. Set up your Ltd, get online,
            and keep the paperwork under control.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <ButtonLink href={user ? "/dashboard" : "/register"} size="lg">
              {user ? "Open your dashboard" : "Create your account"}
              <ArrowRight className="h-4 w-4" />
            </ButtonLink>
            <ButtonLink href="#features" variant="outline" size="lg">
              See what&apos;s inside
            </ButtonLink>
          </div>
          <ul className="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-sm text-slate-500">
            {["No spreadsheets", "No chasing forms", "Everything in one login"].map((t) => (
              <li key={t} className="flex items-center gap-1.5">
                <Check className="h-4 w-4 text-brand-600" /> {t}
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Feature cards */}
      <section id="features" className="border-t border-slate-200 bg-white">
        <div className="mx-auto w-full max-w-6xl px-6 py-16">
          <h2 className="text-2xl font-semibold text-slate-900">Four tools, one platform</h2>
          <p className="mt-2 max-w-2xl text-slate-600">
            Each module works on its own — together they cover the lifecycle of a small UK company.
          </p>
          <div className="mt-8 grid gap-6 sm:grid-cols-2">
            {MODULES.map((m) => {
              const Icon = m.icon;
              return (
                <div
                  key={m.key}
                  className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
                >
                  <div className="flex items-center gap-3">
                    <span className="grid h-10 w-10 place-items-center rounded-lg bg-brand-50 text-brand-600">
                      <Icon className="h-5 w-5" />
                    </span>
                    <div>
                      <h3 className="font-semibold text-slate-900">{m.title}</h3>
                      <p className="text-xs font-medium uppercase tracking-wide text-brand-600">
                        {m.tagline}
                      </p>
                    </div>
                  </div>
                  <p className="mt-4 text-sm text-slate-600">{m.description}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="mx-auto w-full max-w-6xl px-6 py-16">
        <h2 className="text-2xl font-semibold text-slate-900">How it works</h2>
        <ol className="mt-8 grid gap-6 sm:grid-cols-3">
          {STEPS.map((s, i) => (
            <li key={s.title} className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
              <span className="grid h-8 w-8 place-items-center rounded-full bg-slate-900 text-sm font-semibold text-white">
                {i + 1}
              </span>
              <h3 className="mt-4 font-semibold text-slate-900">{s.title}</h3>
              <p className="mt-2 text-sm text-slate-600">{s.body}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* CTA */}
      <section className="bg-brand-600">
        <div className="mx-auto flex w-full max-w-6xl flex-col items-start gap-4 px-6 py-14 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-2xl font-semibold text-white">Ready to set up your company?</h2>
            <p className="mt-1 text-brand-100">It takes a couple of minutes to get started.</p>
          </div>
          <ButtonLink
            href={user ? "/dashboard" : "/register"}
            variant="outline"
            size="lg"
            className="border-white bg-white text-brand-700 hover:bg-brand-50"
          >
            {user ? "Open dashboard" : "Create your account"}
            <ArrowRight className="h-4 w-4" />
          </ButtonLink>
        </div>
      </section>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-3 px-6 py-8 text-sm text-slate-500 sm:flex-row sm:items-center sm:justify-between">
          <Logo />
          <p className="max-w-md sm:text-right">
            A demo platform — company formation, domain registration and tax content are
            illustrative and not a substitute for professional advice.
          </p>
        </div>
      </footer>
    </div>
  );
}
