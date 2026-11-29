import "server-only";
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import type { User } from "@supabase/supabase-js";
import { envValue, supabasePublicEnv } from "@/lib/env";
import { TEST_AUTH_COOKIE, testAuthEnabled } from "@/lib/auth/test-auth";

/** Supabase client acting as the signed-in user (row-level security applies). */
export async function createClient() {
  const env = supabasePublicEnv();
  if (!env) throw new Error("Supabase is not configured: set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.");
  const cookieStore = await cookies();
  return createServerClient(env.url, env.anonKey, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (toSet) => {
        try {
          toSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          // Called from a Server Component: cookies are read-only there. The proxy refreshes the session.
        }
      },
    },
  });
}

/**
 * Supabase client with the service role. Bypasses row-level security, so only use
 * it on the server after checking permissions yourself (e.g. seed, admin tasks).
 */
export function createAdminClient() {
  const env = supabasePublicEnv();
  if (!env) throw new Error("Supabase is not configured.");
  return createSupabaseClient(env.url, envValue("SUPABASE_SERVICE_ROLE_KEY"), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

/** The signed-in user, verified with Supabase Auth, or null. */
export async function getCurrentUser(): Promise<User | null> {
  if (testAuthEnabled()) return getTestUser();
  if (!supabasePublicEnv()) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return null;
  return data.user;
}

/** E2E tests only (see lib/auth/test-auth.ts): the user named by the test cookie. */
async function getTestUser(): Promise<User | null> {
  const id = (await cookies()).get(TEST_AUTH_COOKIE)?.value;
  if (!id || !/^[0-9a-f-]{36}$/i.test(id)) return null;
  const { getDb, schema } = await import("@/lib/db/client");
  const { eq } = await import("drizzle-orm");
  const [row] = await getDb().select().from(schema.users).where(eq(schema.users.id, id));
  if (!row) return null;
  return {
    id: row.id,
    email: row.email,
    user_metadata: { full_name: row.name ?? undefined },
    app_metadata: {},
    aud: "authenticated",
    created_at: row.createdAt.toISOString(),
  } as User;
}
