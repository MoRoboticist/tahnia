import { NextResponse, type NextRequest } from "next/server";
import { sql } from "drizzle-orm";
import { TEST_AUTH_COOKIE, testAuthEnabled } from "@/lib/auth/test-auth";
import { safeNextPath } from "@/lib/auth/redirect";
import { getDb } from "@/lib/db/client";

/**
 * E2E tests only: GET /dev/test-login?email=…&next=…[&age_hours=…] signs in as that email on the
 * plain-Postgres test database. Returns 404 unless test auth is enabled.
 */
export async function GET(request: NextRequest) {
  if (!testAuthEnabled()) return new NextResponse("Not found", { status: 404 });
  const email = request.nextUrl.searchParams.get("email")?.trim().toLowerCase();
  if (!email || !/^[^@\s]+@[^@\s]+$/.test(email)) return new NextResponse("email required", { status: 400 });

  // auth.users exists in the test database (tests/db/supabase-stub.sql); its trigger creates public.users.
  const db = getDb();
  await db.execute(sql`insert into auth.users (email, raw_user_meta_data)
    select ${email}, '{}'::jsonb where not exists (select 1 from auth.users where email = ${email})`);
  const rows = await db.execute<{ id: string }>(sql`select id from auth.users where email = ${email}`);
  const id = rows[0]?.id;
  if (!id) return new NextResponse("could not create user", { status: 500 });

  // Optional ?age_hours=N backdates the account (the payout check holds gifts for accounts under 24 hours old).
  const ageHours = Number(request.nextUrl.searchParams.get("age_hours") ?? 0);
  if (Number.isFinite(ageHours) && ageHours > 0 && ageHours < 24 * 365) {
    await db.execute(sql`update public.users set created_at = now() - make_interval(hours => ${Math.floor(ageHours)}) where id = ${id}`);
  }

  const next = safeNextPath(request.nextUrl.searchParams.get("next"));
  const response = NextResponse.redirect(new URL(next, request.url));
  response.cookies.set(TEST_AUTH_COOKIE, id, { httpOnly: true, sameSite: "lax", path: "/" });
  return response;
}
