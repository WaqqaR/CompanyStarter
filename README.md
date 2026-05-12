# CompanyStarter

A one-stop platform for UK independent contractors and small companies:

- **Company formation** — a guided wizard to register a UK private limited company (name check, registered office, directors, shareholders, SIC codes, an identity-verification / AML step, then submission). A user can run several formations.
- **Domains** — search availability, compare pricing across TLDs, and "register" a domain to your account.
- **AI assistant** — a chatbot grounded in UK Companies House & HMRC matters (filings, Corporation Tax, VAT, PAYE, dividends vs salary, allowable expenses…).
- **Expenses** — upload a receipt or invoice; it's read automatically (vendor, date, total, VAT, line items), categorised, and added to your books with per-category totals.

> This is a working scaffold/demo. Company formation, domain registration and tax content are illustrative — not professional advice, and nothing is actually filed with Companies House or a registrar unless you wire up the real APIs (see [Extending](#extending)).

## Tech stack

- **Next.js 16** (App Router) + **TypeScript** + **Tailwind CSS v4**
- **Prisma** ORM — **SQLite** by default for zero-setup local dev (one-line switch to PostgreSQL — see below)
- **Auth.js (NextAuth v5)** — email/password credentials, JWT sessions
- **Anthropic Claude** — powers the assistant (streaming chat, with prompt caching) and receipt OCR (vision → structured data). Defaults to `claude-sonnet-4-6`; degrades gracefully when no API key is set.
- **File storage** — local disk in dev; Cloudflare R2 / any S3-compatible bucket in production (zero code changes — just set env vars).

## Getting started

```bash
# 1. Install dependencies (runs `prisma generate` automatically)
npm install

# 2. Create your env file
cp .env.example .env
#   - set AUTH_SECRET to a long random string (or run: npx auth secret)
#   - optionally set ANTHROPIC_API_KEY to enable the assistant + receipt OCR

# 3. Set up the database (creates ./dev.db, applies migrations, runs the seed)
npx prisma migrate dev
# (or, on an existing db, seed the demo account: npx prisma db seed)

# 4. Run it
npm run dev
```

Open <http://localhost:3000> and click **Get started** to create an account — or sign
in with the seeded demo account **demo@companystarter.test** / **password123** (in
development the login form is prefilled with it, so you just hit Sign in). Sessions
last 30 days, so you stay signed in across restarts.

### Environment variables

See `.env.example`. The important ones:

| Variable | Required | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | yes | DB connection. Default `file:./dev.db` (SQLite). |
| `AUTH_SECRET` | yes | Signs session JWTs. Generate with `npx auth secret`. |
| `ANTHROPIC_API_KEY` | no | Enables the AI assistant and receipt extraction. Without it, the assistant replies with GOV.UK pointers and receipts are stored for manual entry. |
| `ANTHROPIC_CHAT_MODEL` / `ANTHROPIC_VISION_MODEL` | no | Override the Claude models. Default `claude-sonnet-4-6` (cheaper: `claude-haiku-4-5`; stronger: `claude-opus-4-7`). |
| `COMPANIES_HOUSE_API_KEY` | no | Enables live company-name availability checks. Falls back to a local heuristic. |
| `KYC_PROVIDER`, `KYC_API_KEY` | no | Wire the wizard's identity step to a real IDV provider (Onfido/Persona/Veriff/Yoti…). Unset → details are recorded and a pass is simulated. |
| `DOMAIN_REGISTRAR*` | no | Hook up a real registrar. Falls back to simulated availability/pricing. |
| `R2_ACCOUNT_ID`, `R2_BUCKET`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY` (or `S3_ENDPOINT`) | for serverless | Store receipts in Cloudflare R2 / S3. If unset, files go to `./uploads` on local disk — fine for a VPS, **not** for Vercel/Netlify (ephemeral disk). |

## Useful scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the dev server |
| `npm run build` / `npm start` | Production build / serve |
| `npm run lint` | ESLint |
| `npm run db:migrate` | `prisma migrate dev` |
| `npm run db:seed` | Seed the demo account (`demo@companystarter.test` / `password123`) |
| `npm run db:studio` | Open Prisma Studio |
| `npm run db:reset` | Drop & recreate the dev database (re-runs the seed) |
| `npm run db:up` | Start the bundled Postgres container (see below) |

## Using PostgreSQL instead of SQLite

1. Start a local Postgres (a `docker-compose.yml` is included):
   ```bash
   docker compose up -d        # or: npm run db:up
   ```
2. In `prisma/schema.prisma`, change the datasource provider:
   ```prisma
   datasource db {
     provider = "postgresql"
     url      = env("DATABASE_URL")
   }
   ```
3. Set `DATABASE_URL` in `.env`:
   ```
   DATABASE_URL="postgresql://companystarter:companystarter@localhost:5432/companystarter?schema=public"
   ```
4. Recreate the migrations against Postgres:
   ```bash
   rm -rf prisma/migrations
   npx prisma migrate dev --name init
   ```

Any hosted Postgres (Neon, Supabase, RDS…) works too — just point `DATABASE_URL` at it.

## Project structure

```
src/
  app/
    (auth)/            login, register, sign-in/up server actions
    (app)/             authenticated area (sidebar layout + requireUser)
      dashboard/       overview cards + per-module status
      company/         list of formations · wizard/ (multi-step) · [id]/ (details)
      domains/         search + "your domains"
      assistant/       conversation list + [conversationId]/ chat (streams)
      expenses/        upload + list + [id]/ detail/edit
    api/
      auth/[...nextauth]/   Auth.js handler
      assistant/chat/       streaming chat endpoint
      receipts/[id]/        serves uploaded receipt files (ownership-checked)
      kyc-documents/[id]/   serves uploaded identity documents (ownership-checked)
    page.tsx           marketing landing page
  components/           UI primitives (button, card, input, badge…) + shell
  lib/
    auth.ts             currentUser() / requireUser() helpers
    prisma.ts           Prisma client singleton
    anthropic.ts        Claude client + aiEnabled flag
    assistant.ts        system prompt, suggestions, fallback answer
    companies-house.ts  name validation/availability + SIC codes
    company-wizard.ts   wizard step metadata + types
    kyc.ts              identity-verification stub + provider hook
    domains.ts          domain search/pricing simulation + registrar hook
    expenses.ts         expense categories + Claude-vision extraction
    storage.ts          receipt storage — R2/S3 when configured, else local ./uploads
  auth.ts               NextAuth config (credentials, JWT)
  types/next-auth.d.ts  session/jwt type augmentation
prisma/schema.prisma    data model (User, CompanyFormation, DomainPurchase, Conversation, Message, Expense, Receipt)
uploads/                uploaded receipt files in local-disk mode (gitignored)
```

## Extending

The integration points are deliberately isolated so you can make them real without touching the UI:

- **Companies House** — `src/lib/companies-house.ts` (`checkCompanyName`) already calls the live search API when `COMPANIES_HOUSE_API_KEY` is set; add the incorporation submission call in `submitFormationAction` (`src/app/(app)/company/actions.ts`). Filing on behalf of others means becoming a registered ACSP and being AML-supervised.
- **Identity verification / KYC** — `src/lib/kyc.ts` (`verifyIdentity`) is a stub; implement a real IDV provider check (create-check → webhook/poll) and set `kycStatus` accordingly. The wizard already collects the applicant's details + an optional document copy.
- **Domain registrar** — implement `registerDomain` (and an availability lookup) in `src/lib/domains.ts`.
- **AI** — swap models via env vars, change the prompts in `src/lib/assistant.ts`, or adjust the extraction tool schema in `src/lib/expenses.ts`. The chat call already uses prompt caching for the system prompt + conversation prefix.
- **File storage** — `src/lib/storage.ts` already speaks S3; set the `R2_*` (or `S3_ENDPOINT`) env vars to switch from local disk to R2/S3/MinIO with no code changes. To swap to Vercel Blob etc., reimplement `saveFile`/`readFileByKey`/`deleteFile` there.

## Deploying

- **Vercel / Netlify / other serverless:** set `DATABASE_URL` (a hosted Postgres — Neon/Supabase), `AUTH_SECRET`, `ANTHROPIC_API_KEY`, and the `R2_*` storage vars (the local-disk fallback won't survive between requests). Switch the Prisma provider to `postgresql` (see above) before the first deploy.
- **A VPS / single server:** local-disk storage is fine; you can keep SQLite for small scale or run the bundled Postgres.

## Notes & limitations

- Auth uses email/password with JWT sessions (no email verification or password reset yet).
- Route protection is enforced in the authenticated layout via `requireUser()` (there's no edge middleware — Next 16 is mid-migration from `middleware` to `proxy`).
- The dev database is SQLite; `Json` columns are stored as text. The schema is written to be portable to Postgres.
- The identity-verification step is a stub. If you actually file incorporations for users you're a TCSP/ACSP under UK law — AML supervision, real KYC, an MLRO, SARs etc. are required. Not legal advice; check with an AML specialist.
