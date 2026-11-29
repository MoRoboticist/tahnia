/**
 * pnpm db:seed — demo data for local development (docs/brief.md → M0).
 *
 * Creates: one company, one company admin, one organiser, 10 people with
 * birthdays and start dates, and 2 sample boards. Safe to run more than once.
 *
 * Sign-in accounts are created through the Supabase Admin API so that Auth and
 * public.users stay in step. Set SEED_ADMIN_EMAIL / SEED_ORGANISER_EMAIL to
 * inboxes you can read, then sign in with a magic link as either person.
 *
 * SEED_AUTH_MODE=sql inserts the accounts straight into auth.users instead. Only
 * use that on the plain-Postgres test database (tests/db/supabase-stub.sql).
 */
import { config } from "dotenv";
import { and, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { createClient } from "@supabase/supabase-js";
import { aedToFils } from "../money";
import { generateBoardSlug, generateToken, hashToken } from "../security/tokens";
import * as schema from "./schema";

config({ path: ".env.local", quiet: true });

const COMPANY_SLUG = "demo-falcon-logistics";
const DAY = 24 * 60 * 60 * 1000;

type SeedUser = { email: string; name: string; locale: "en" | "ar" };

const admin: SeedUser = {
  email: process.env.SEED_ADMIN_EMAIL || "admin@example.com",
  name: "Mariam Al Hashimi",
  locale: "ar",
};
const organiser: SeedUser = {
  email: process.env.SEED_ORGANISER_EMAIL || "organiser@example.com",
  name: "Rahul Menon",
  locale: "en",
};

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set. Copy .env.example to .env.local and fill it in.`);
  return value;
}

/** Month and day `daysFromNow` days ahead, so upcoming occasions always have something to show. */
function monthDayFromNow(daysFromNow: number) {
  const d = new Date(Date.now() + daysFromNow * DAY);
  return { month: d.getUTCMonth() + 1, day: d.getUTCDate() };
}

/** ISO date (YYYY-MM-DD) for the same day `yearsAgo` years ago, shifted by `daysFromNow`. */
function anniversaryDate(yearsAgo: number, daysFromNow: number) {
  const d = new Date(Date.now() + daysFromNow * DAY);
  d.setUTCFullYear(d.getUTCFullYear() - yearsAgo);
  return d.toISOString().slice(0, 10);
}

function dateFromNow(daysFromNow: number) {
  return new Date(Date.now() + daysFromNow * DAY).toISOString().slice(0, 10);
}

async function ensureAuthUser(sql: postgres.Sql, user: SeedUser): Promise<string> {
  if (process.env.SEED_AUTH_MODE === "sql") {
    const [row] = await sql<{ id: string }[]>`
      insert into auth.users (email, raw_user_meta_data)
      select ${user.email}, ${JSON.stringify({ full_name: user.name, locale: user.locale })}::jsonb
      where not exists (select 1 from auth.users where email = ${user.email})
      returning id`;
    if (row) return row.id;
    const [existing] = await sql<{ id: string }[]>`select id from auth.users where email = ${user.email}`;
    return existing!.id;
  }

  const supabase = createClient(
    requireEnv("NEXT_PUBLIC_SUPABASE_URL"),
    requireEnv("SUPABASE_SERVICE_ROLE_KEY"),
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
  const created = await supabase.auth.admin.createUser({
    email: user.email,
    email_confirm: true,
    user_metadata: { full_name: user.name, locale: user.locale },
  });
  if (created.data.user) return created.data.user.id;

  // Already registered: find the existing account.
  for (let page = 1; page < 50; page++) {
    const { data, error } = await supabase.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw error;
    const found = data.users.find((u) => u.email?.toLowerCase() === user.email.toLowerCase());
    if (found) return found.id;
    if (data.users.length < 200) break;
  }
  throw new Error(`Could not create or find ${user.email}: ${created.error?.message ?? "unknown error"}`);
}

async function main() {
  const sql = postgres(requireEnv("DATABASE_URL"), { max: 1, prepare: false, onnotice: () => {} });
  const db = drizzle(sql, { schema });
  const t = schema;

  try {
    console.log("Seeding Tahnia demo data…");

    // Accounts (the auth trigger creates the public.users rows; keep names and locales current).
    const adminId = await ensureAuthUser(sql, admin);
    const organiserId = await ensureAuthUser(sql, organiser);
    for (const [id, u] of [
      [adminId, admin],
      [organiserId, organiser],
    ] as const) {
      await db
        .insert(t.users)
        .values({ id, email: u.email, name: u.name, locale: u.locale })
        .onConflictDoUpdate({ target: t.users.id, set: { name: u.name, locale: u.locale } });
    }

    // Company
    const [company] = await db
      .insert(t.companies)
      .values({
        name: "Falcon Logistics (demo)",
        slug: COMPANY_SLUG,
        defaultLocale: "en",
        plan: "free",
        brandColor: "#B83F24",
      })
      .onConflictDoUpdate({ target: t.companies.slug, set: { name: "Falcon Logistics (demo)" } })
      .returning();
    const companyId = company!.id;

    await db
      .insert(t.companyMembers)
      .values([
        { companyId, userId: adminId, role: "admin" },
        { companyId, userId: organiserId, role: "organiser" },
      ])
      .onConflictDoNothing();

    // People calendar: 10 people, several with occasions in the next 60 days.
    await db.delete(t.people).where(eq(t.people.companyId, companyId));
    const b = monthDayFromNow;
    const people: Omit<typeof t.people.$inferInsert, "companyId">[] = [
      { fullName: "Sara Al Mansoori", email: "sara@example.com", team: "Operations", birthdayMonth: b(5).month, birthdayDay: b(5).day, startDate: anniversaryDate(4, 40), leavingDate: dateFromNow(6), preferredLocale: "ar" },
      { fullName: "Omar Khalid", email: "omar@example.com", team: "Finance", birthdayMonth: b(12).month, birthdayDay: b(12).day, startDate: anniversaryDate(2, 90), preferredLocale: "ar" },
      { fullName: "Priya Nair", email: "priya@example.com", team: "Marketing", birthdayMonth: b(70).month, birthdayDay: b(70).day, startDate: anniversaryDate(3, 9), preferredLocale: "en" },
      { fullName: "James O'Connor", email: "james@example.com", team: "Sales", birthdayMonth: b(25).month, birthdayDay: b(25).day, startDate: anniversaryDate(1, 120), preferredLocale: "en" },
      { fullName: "Fatima Hassan", email: "fatima@example.com", team: "HR", birthdayMonth: b(150).month, birthdayDay: b(150).day, startDate: anniversaryDate(5, 30), preferredLocale: "ar" },
      { fullName: "Ahmed Al Zaabi", email: "ahmed@example.com", team: "Operations", birthdayMonth: b(44).month, birthdayDay: b(44).day, startDate: anniversaryDate(6, 200), preferredLocale: "ar" },
      { fullName: "Maria Santos", email: "maria@example.com", team: "Customer Care", birthdayMonth: b(200).month, birthdayDay: b(200).day, startDate: anniversaryDate(2, 18), preferredLocale: "en" },
      { fullName: "Yousef Haddad", email: "yousef@example.com", team: "IT", birthdayMonth: b(3).month, birthdayDay: b(3).day, startDate: anniversaryDate(1, 300), preferredLocale: "ar" },
      { fullName: "Aisha Rahman", email: "aisha@example.com", team: "Legal", birthdayMonth: b(90).month, birthdayDay: b(90).day, startDate: anniversaryDate(8, 55), preferredLocale: "en" },
      { fullName: "Chen Wei", email: "chen@example.com", team: "Finance", birthdayMonth: b(33).month, birthdayDay: b(33).day, startDate: anniversaryDate(3, 250), leavingDate: dateFromNow(45), preferredLocale: "en" },
    ];
    await db.insert(t.people).values(people.map((p) => ({ ...p, companyId })));

    // Two sample boards owned by the organiser (found by title so re-runs don't duplicate them).
    const sampleBoards = [
      {
        title: "Farewell, Sara!",
        occasion: "farewell" as const,
        recipientName: "Sara Al Mansoori",
        recipientEmail: "sara@example.com",
        status: "collecting" as const,
        locale: "en" as const,
        deadlineAt: new Date(Date.now() + 5 * DAY),
        revealAt: new Date(Date.now() + 6 * DAY),
        giftPotEnabled: true,
        suggestedAmountFils: aedToFils(50),
        targetAmountFils: aedToFils(1_250),
        designId: "workplace-confetti",
      },
      {
        title: "عيد ميلاد سعيد يا عمر",
        occasion: "birthday" as const,
        recipientName: "Omar Khalid",
        recipientEmail: "omar@example.com",
        status: "draft" as const,
        locale: "ar" as const,
        deadlineAt: new Date(Date.now() + 11 * DAY),
        revealAt: new Date(Date.now() + 12 * DAY),
        giftPotEnabled: false,
        suggestedAmountFils: null,
        targetAmountFils: null,
        designId: "celebration-balloons",
      },
    ];

    for (const board of sampleBoards) {
      const existing = await db
        .select({ id: t.boards.id })
        .from(t.boards)
        .where(and(eq(t.boards.organiserId, organiserId), eq(t.boards.title, board.title)));
      if (existing.length > 0) continue;

      const [created] = await db
        .insert(t.boards)
        .values({ ...board, slug: generateBoardSlug(), companyId, organiserId })
        .returning();
      await db.insert(t.auditLog).values({
        actorId: organiserId,
        action: "board.created",
        entity: "board",
        entityId: created!.id,
        after: { title: created!.title, status: created!.status },
        reason: "seed",
      });

      if (board.occasion === "farewell") {
        await db.insert(t.posts).values([
          {
            boardId: created!.id,
            authorName: "Omar Khalid",
            authorToken: hashToken(generateToken()),
            body: "Sara, thank you for four brilliant years. The Expo project wouldn't have happened without you. Good luck!",
            language: "en",
            moderationStatus: "approved",
          },
          {
            boardId: created!.id,
            authorName: "فاطمة حسن",
            authorToken: hashToken(generateToken()),
            body: "سارة، سنفتقد ابتسامتك وروحك الجميلة في الفريق. نتمنى لك كل التوفيق في خطوتك القادمة!",
            language: "ar",
            moderationStatus: "approved",
          },
        ]);
      }
    }

    console.log("✓ Seed complete");
    console.log(`  Company admin: ${admin.email}`);
    console.log(`  Organiser:     ${organiser.email}`);
  } finally {
    await sql.end();
  }
}

main().catch((err) => {
  console.error("✗ Seed failed:", err instanceof Error ? err.message : err);
  process.exit(1);
});
