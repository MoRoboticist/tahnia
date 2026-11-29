import { NextResponse, type NextRequest } from "next/server";
import { sql } from "drizzle-orm";
import { testAuthEnabled } from "@/lib/auth/test-auth";
import { getDb } from "@/lib/db/client";

/**
 * E2E tests only: GET /dev/time-travel?slug=… moves a board's deadline and reveal
 * time into the past, so tests can check the reveal without waiting.
 * Returns 404 unless test auth is enabled (never on Vercel).
 */
export async function GET(request: NextRequest) {
  if (!testAuthEnabled()) return new NextResponse("Not found", { status: 404 });
  const slug = request.nextUrl.searchParams.get("slug") ?? "";
  if (!/^[0-9A-Za-z]{10,64}$/.test(slug)) return new NextResponse("slug required", { status: 400 });
  await getDb().execute(
    sql`update boards set deadline_at = now() - interval '2 minutes', reveal_at = now() - interval '1 minute' where slug = ${slug}`,
  );
  return NextResponse.json({ ok: true });
}
