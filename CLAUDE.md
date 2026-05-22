@AGENTS.md

# CompanyStarter — project notes for Claude

One-stop platform for UK contractors & small companies. Four modules: **company formation** (`/company` lists a user's formations; `/company/wizard?id=…` is the multi-step wizard; `/company/[id]` shows a submitted one — a user can have several), **domains** (`/domains`), **AI assistant** (`/assistant`, streams from Claude), **expenses** (`/expenses`, receipt OCR via Claude vision). See `README.md` for the full picture.

## Stack & conventions

- Next.js 16 App Router, TypeScript, Tailwind v4 (`@theme` in `src/app/globals.css`, brand colours `brand-50…900`).
- Prisma + **Postgres** everywhere (required for serverless). Production uses **Neon** (Vercel Marketplace integration — sets `DATABASE_URL` + `DATABASE_URL_UNPOOLED`); local dev uses the bundled docker-compose Postgres (`npm run db:up`) or a Neon branch. The datasource uses `directUrl` for migrations. Migrations in `prisma/migrations/`.
- Auth.js v5 (`src/auth.ts`) — credentials provider, JWT sessions. **No middleware** — protect server components/route handlers with `requireUser()` / `currentUser()` from `src/lib/auth.ts`. The `(app)` route group layout already guards everything under it.
- Anthropic SDK in `src/lib/anthropic.ts` — `getAnthropic()` returns `null` when `ANTHROPIC_API_KEY` is unset; **always handle that branch** (`aiEnabled` flag). Default model `claude-sonnet-4-6`, overridable via env. The chat route (`api/assistant/chat`) sends the system prompt + last message with `cache_control: ephemeral` (prompt caching).
- UI primitives in `src/components/ui/` (`Button`/`ButtonLink`, `Card*`, `Input`/`Textarea`/`Select`/`Field`, `Badge`). Use `cn()` from `src/lib/utils.ts`; money is stored in **pence** (`formatMoney`, `parsePence`).
- Forms: server actions in each module's `actions.ts`. Interactive forms use `useActionState` in a `"use client"` form component returning `{ error?, fieldErrors? }`; non-interactive ones (`startFormationAction`, delete buttons) are plain `<form action={fn}>`. Server actions that succeed call `redirect()`.
- External integrations are stubbed but isolated: `companies-house.ts`, `kyc.ts` (`verifyIdentity` — wizard step 5; stub returns "verified", real provider via `KYC_PROVIDER`/`KYC_API_KEY`), `domains.ts` (`registerDomain`), `storage.ts` (hybrid: R2/S3 when `R2_*`/`S3_ENDPOINT` env set, else local `./uploads`). Don't scatter integration logic into pages. Wizard steps: see `STEP` in `company-wizard.ts` (name, office, director, shares, activities, identity, review).

## Commands

`npm run dev` · `npm run build` · `npm run lint` · `npm run db:migrate` · `npm run db:studio` · `npm run db:reset`

After changing `prisma/schema.prisma`, run `npx prisma migrate dev`. After install, `prisma generate` runs via `postinstall`.
