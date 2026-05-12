# CompanyStarter

A one-stop platform for UK independent contractors and small companies:

- **Company formation** — a guided wizard to register a UK private limited company (name check, registered office, directors, shareholders, SIC codes, submission).
- **Domains** — search availability, compare pricing across TLDs, and "register" a domain to your account.
- **AI assistant** — a chatbot grounded in UK Companies House & HMRC matters (filings, Corporation Tax, VAT, PAYE, dividends vs salary, allowable expenses…).
- **Expenses** — upload a receipt or invoice; it's read automatically (vendor, date, total, VAT, line items), categorised, and added to your books with per-category totals.

> This is a working scaffold/demo. Company formation, domain registration and tax content are illustrative — not professional advice, and nothing is actually filed with Companies House or a registrar unless you wire up the real APIs (see [Extending](#extending)).

## Tech stack

- **Next.js 16** (App Router) + **TypeScript** + **Tailwind CSS v4**
- **Prisma** ORM — **SQLite** by default for zero-setup local dev (one-line switch to PostgreSQL — see below)
- **Auth.js (NextAuth v5)** — email/password credentials, JWT sessions
- **Anthropic Claude** — powers the assistant (streaming chat) and receipt OCR (vision → structured data). The app degrades gracefully when no API key is set.

## Getting started

```bash
# 1. Install dependencies (runs `prisma generate` automatically)
npm install

# 2. Create your env file
cp .env.example .env
#   - set AUTH_SECRET to a long random string (or run: npx auth secret)
#   - optionally set ANTHROPIC_API_KEY to enable the assistant + receipt OCR

# 3. Set up the database (creates ./dev.db and applies migrations)
npx prisma migrate dev

# 4. Run it
npm run dev
```

Open <http://localhost:3000>, click **Get started**, create an account, and you're in.

### Environment variables

See `.env.example`. The important ones:

| Variable | Required | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | yes | DB connection. Default `file:./dev.db` (SQLite). |
| `AUTH_SECRET` | yes | Signs session JWTs. Generate with `npx auth secret`. |
| `ANTHROPIC_API_KEY` | no | Enables the AI assistant and receipt extraction. Without it, the assistant replies with GOV.UK pointers and receipts are stored for manual entry. |
| `ANTHROPIC_CHAT_MODEL` / `ANTHROPIC_VISION_MODEL` | no | Override the Claude models used. |
| `COMPANIES_HOUSE_API_KEY` | no | Enables live company-name availability checks. Falls back to a local heuristic. |
| `DOMAIN_REGISTRAR*` | no | Hook up a real registrar. Falls back to simulated availability/pricing. |

## Useful scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the dev server |
| `npm run build` / `npm start` | Production build / serve |
| `npm run lint` | ESLint |
| `npm run db:migrate` | `prisma migrate dev` |
| `npm run db:studio` | Open Prisma Studio |
| `npm run db:reset` | Drop & recreate the dev database |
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
      company/         formation overview + wizard/  (multi-step, server actions)
      domains/         search + "your domains"
      assistant/       conversation list + [conversationId]/ chat (streams)
      expenses/        upload + list + [id]/ detail/edit
    api/
      auth/[...nextauth]/   Auth.js handler
      assistant/chat/       streaming chat endpoint
      receipts/[id]/        serves uploaded receipt files (ownership-checked)
    page.tsx           marketing landing page
  components/           UI primitives (button, card, input, badge…) + shell
  lib/
    auth.ts             currentUser() / requireUser() helpers
    prisma.ts           Prisma client singleton
    anthropic.ts        Claude client + aiEnabled flag
    assistant.ts        system prompt, suggestions, fallback answer
    companies-house.ts  name validation/availability + SIC codes
    company-wizard.ts   wizard step metadata + types
    domains.ts          domain search/pricing simulation + registrar hook
    expenses.ts         expense categories + Claude-vision extraction
    storage.ts          local file store for receipts (./uploads)
  auth.ts               NextAuth config (credentials, JWT)
  types/next-auth.d.ts  session/jwt type augmentation
prisma/schema.prisma    data model (User, CompanyFormation, DomainPurchase, Conversation, Message, Expense, Receipt)
uploads/                uploaded receipt files (gitignored)
```

## Extending

The integration points are deliberately isolated so you can make them real without touching the UI:

- **Companies House** — `src/lib/companies-house.ts` (`checkCompanyName`) already calls the live search API when `COMPANIES_HOUSE_API_KEY` is set; add the incorporation submission call in `submitFormationAction` (`src/app/(app)/company/actions.ts`).
- **Domain registrar** — implement `registerDomain` (and an availability lookup) in `src/lib/domains.ts`.
- **AI** — swap models via env vars, or change the prompts in `src/lib/assistant.ts` / the extraction tool schema in `src/lib/expenses.ts`.
- **File storage** — `src/lib/storage.ts` is a thin local-disk implementation; replace it with S3/R2/Blob and nothing else changes.

## Notes & limitations

- Auth uses email/password with JWT sessions (no email verification or password reset yet).
- Route protection is enforced in the authenticated layout via `requireUser()` (there's no edge middleware — Next 16 is mid-migration from `middleware` to `proxy`).
- The dev database is SQLite; `Json` columns are stored as text. The schema is written to be portable to Postgres.
