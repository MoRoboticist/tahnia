/**
 * Test-only sign-in for end-to-end tests in CI, where there's no Supabase Auth
 * server (the database is plain Postgres with tests/db/supabase-stub.sql).
 *
 * It is ON only when E2E_TEST_AUTH=1 AND the app is not running on Vercel.
 * Never set E2E_TEST_AUTH anywhere else. See docs/decisions.md.
 */
export const TEST_AUTH_COOKIE = "tahnia_e2e_user";

export function testAuthEnabled(): boolean {
  return process.env.E2E_TEST_AUTH === "1" && !process.env.VERCEL && !process.env.VERCEL_ENV;
}
