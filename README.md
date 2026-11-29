# Tahnia (تهنئة)

Celebrate someone as a group: a shared board of messages, photos, videos and voice notes,
plus an optional group gift in AED, with AI doing most of the organiser's work.
UAE workplaces first. English and Arabic (right-to-left).

- **Spec:** [`docs/brief.md`](docs/brief.md). This is the source of truth.
- **Working rules:** [`CLAUDE.md`](CLAUDE.md)
- **Decisions not covered by the brief:** [`docs/decisions.md`](docs/decisions.md)

Current milestone: **M3, Gift pot with mock providers** (built before M2 by founder decision). No real money moves.

## Run it locally from scratch

You need **Node.js 22+** and **pnpm 10** (`corepack enable` gives you the right pnpm).

### 1. Install

```bash
pnpm install
cp .env.example .env.local
```

### 2. Create a Supabase project (free plan)

1. At [supabase.com](https://supabase.com), create a project. Pick an EU region (for example Frankfurt) and save the database password.
2. **Project Settings → API:** copy these into `.env.local`:
   - Project URL → `NEXT_PUBLIC_SUPABASE_URL`
   - `anon` / publishable key → `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `service_role` / secret key → `SUPABASE_SERVICE_ROLE_KEY` (server only, never share it)
3. **Connect → Session pooler:** copy the connection string into `DATABASE_URL` and put your database password in it.
4. **Authentication → URL Configuration:**
   - Site URL: `http://localhost:3000`
   - Redirect URLs: add `http://localhost:3000/**`
5. **Authentication → Sign In / Providers → Email:** leave it on. It sends the magic links.
   Supabase's built-in email only sends a few emails per hour, which is fine for development.

### 3. Turn on Google sign-in (optional for a first run)

1. In [Google Cloud Console](https://console.cloud.google.com), go to **APIs & Services → Credentials → Create credentials → OAuth client ID → Web application**.
2. Under **Authorised redirect URIs**, add the callback URL that Supabase shows under
   **Authentication → Sign In / Providers → Google** (it looks like `https://<project>.supabase.co/auth/v1/callback`).
3. Paste the Google client ID and secret into that Supabase Google provider page and enable it.
   They go into Supabase, not into `.env.local`.

### 4. Create the database and demo data

```bash
pnpm db:migrate   # creates the 13 tables, row-level security and policies
pnpm db:seed      # demo company, admin, organiser, 10 people, 2 boards
```

To sign in as the seeded people, first set `SEED_ADMIN_EMAIL` and `SEED_ORGANISER_EMAIL` in
`.env.local` to inboxes you can read, then run the seed. It's safe to run again.

### 5. Start

```bash
pnpm dev
```

Open <http://localhost:3000>. It redirects to `/en` or `/ar`, depending on your browser language.
Go to **Sign in**, enter your email, open the link **in the same browser**, and you land on **My boards** (`/en/app`).

### Optional services

| Service | What to do | Variable |
| --- | --- | --- |
| Sentry | Create a Next.js project and copy its DSN | `SENTRY_DSN` |
| PostHog (EU cloud) | Create a project and copy the project API key. No events are sent yet. | `NEXT_PUBLIC_POSTHOG_KEY` |

Anthropic, Resend, Inngest and the webhook secrets aren't used until later milestones.
Payment and gift providers stay on `mock`.

## Deploying on Vercel

1. Import `MoRoboticist/tahnia` in Vercel (default settings). Every push to `main` deploys production; other branches get preview URLs.
2. **Settings → Environment Variables:** add the same Supabase values as `.env.local`
   (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `DATABASE_URL`)
   and optionally `SENTRY_DSN` and `NEXT_PUBLIC_POSTHOG_KEY`. Redeploy after adding them.
3. **Supabase → Authentication → URL Configuration:** set Site URL to your Vercel address
   (for example `https://tahnia.vercel.app`) and add these redirect URLs:
   `https://tahnia.vercel.app/**` and `https://*-<your-vercel-team>.vercel.app/**` (previews), and keep `http://localhost:3000/**`.

### Database on Supabase (no local setup needed)

The **Database** GitHub Action applies `drizzle/` migrations to the database in the `DATABASE_URL`
repository secret (Settings → Secrets and variables → Actions). It runs by itself when migrations change
on `main`. To run it by hand or load the demo data: **Actions → Database → Run workflow**. The demo data
also needs the `NEXT_PUBLIC_SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` secrets.

## Commands

| Command | What it does |
| --- | --- |
| `pnpm dev` | Development server on port 3000 |
| `pnpm build` / `pnpm start` | Production build and server |
| `pnpm lint` | ESLint |
| `pnpm typecheck` | Generates Next.js route types, then runs `tsc` (strict) |
| `pnpm test` | Vitest unit tests (plus database tests when `TEST_DATABASE_URL` is set) |
| `pnpm test:e2e` | Playwright tests at 360 px in English and Arabic (starts the dev server if needed). The main-flow test needs `E2E_TEST_AUTH=1` and the test database (below) |
| `pnpm db:generate` | Generates a new SQL migration after you change `lib/db/schema.ts` |
| `pnpm db:migrate` | Applies migrations in `drizzle/` to `DATABASE_URL` |
| `pnpm db:seed` | Demo data |

The first time you run Playwright, install its browser with `pnpm exec playwright install chromium`.

### Database tests

`tests/db/rls.test.ts` checks the row-level security policies against real Postgres. To run it,
use an **empty, throwaway** Postgres database (never your Supabase project):

```bash
createdb tahnia_test
psql tahnia_test -f tests/db/supabase-stub.sql   # stand-in for Supabase's auth schema and roles
DATABASE_URL=postgres://localhost/tahnia_test SEED_AUTH_MODE=sql pnpm db:migrate
TEST_DATABASE_URL=postgres://localhost/tahnia_test pnpm test
```

CI runs these on every push.

### End-to-end tests with a test database

The main-flow test signs in with a test-only route and jumps past the reveal time. Both only work
with `E2E_TEST_AUTH=1`, on the throwaway database above (never on Vercel or your Supabase project):

```bash
DATABASE_URL=postgres://localhost/tahnia_test E2E_TEST_AUTH=1 pnpm dev
```
```bash
E2E_TEST_AUTH=1 PLAYWRIGHT_BASE_URL=http://localhost:3000 pnpm test:e2e
```

### Email and background jobs

- **Email:** without `RESEND_API_KEY`, emails go to a test outbox. In development you can read it at
  <http://localhost:3000/dev/outbox>.
- **Background jobs:** Inngest closes and reveals boards on time. Locally run `npx inngest-cli@latest dev`
  and set `INNGEST_DEV=1`. Without Inngest, boards still change status whenever someone opens them.

## How the code is organised

```
app/[locale]/         pages under /en and /ar (landing, signin, app = My boards)
app/auth/callback/    Supabase sign-in callback (magic link and Google)
components/ui/        shadcn/ui components, styled only with design tokens
components/site/      header and language switch
i18n/                 next-intl routing (en, ar; dir="rtl" for Arabic)
messages/             all interface text: en.json, ar.json
lib/config/rules.ts   every business-rule number from the brief, and nowhere else
lib/db/               Drizzle schema, client, seed
lib/providers/        PaymentProvider, GiftProvider, EmailProvider interfaces and mocks
lib/ai/               Anthropic client and prompts/ (features arrive in M2)
lib/supabase/         Supabase clients for server components, actions and the proxy
drizzle/              SQL migrations (0001_security.sql holds row-level security)
proxy.ts              locale routing, session refresh, /app sign-in guard
tests/                unit/, db/, e2e/, ai/
```

### Rules worth knowing before you change anything

- Money is integer **fils** with currency `AED`. Never use floats.
- Use only design tokens (`bg-coral-700`, `text-ink-600`, `rounded-card` …). The default Tailwind palette is switched off.
- Use logical CSS properties (`ms-`, `me-`, `ps-`, `pe-`, `start-`, `end-`), never left or right.
- Put every piece of interface text in `messages/en.json` and `messages/ar.json`.
- The server's database connection bypasses row-level security, so check permissions on the server first.
