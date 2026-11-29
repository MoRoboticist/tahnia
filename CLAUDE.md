# Tahnia

Tahnia is a web app for celebrating someone as a group: a shared board of
messages, photos and videos, plus an optional group gift paid in AED, with AI
helping the organiser. UAE workplaces first. English and Arabic (RTL).

## Source of truth
- Full spec: docs/brief.md. Read the relevant section before any task.
- Decisions not in the brief: add them to docs/decisions.md.
- Build one milestone at a time (M0-M6 in the brief). Don't start the next
  until the current one meets its definition of done.

## Stack
Next.js (App Router) + TypeScript strict, Tailwind + shadcn/ui, next-intl
(en, ar), Supabase (Postgres, Auth, Storage), Drizzle, Inngest, Resend,
Anthropic API, Sentry, PostHog, Vitest, Playwright.

## Rules
- Money: integers in fils, currency "AED". Never floats.
- Never handle card data. Payments and gifts only through the PaymentProvider
  and GiftProvider interfaces in lib/providers/. Mocks are the default.
- Permissions are checked on the server and with row-level security.
- All UI text in message files (en.json, ar.json). Use logical CSS properties
  (ms-/me-/ps-/pe-), never left/right. Check every screen in Arabic.
- All AI calls go through lib/ai/, return Zod-validated JSON, have a
  non-AI fallback, and never act without a person confirming.
- Charity or fundraising appeals are never allowed: moderation holds them.
- Business-rule numbers live only in lib/config/rules.ts.
- Design tokens only (coral-700 for primary buttons; never white text on
  coral-500). Font: Readex Pro.
- Mobile first: test at 360 px.

## Commands
- pnpm dev, pnpm test, pnpm test:e2e, pnpm lint, pnpm typecheck,
  pnpm db:migrate, pnpm db:seed

## Before saying a task is done
- Lint, typecheck and tests pass. New logic has unit tests.
- The main flow has a Playwright test in en and ar.
- List anything stubbed, skipped or assumed.
