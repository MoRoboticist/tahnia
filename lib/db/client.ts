import "server-only";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { envValue } from "@/lib/env";
import * as schema from "./schema";

/**
 * Server-side database access. This connection uses the database owner role and
 * BYPASSES row-level security, so every query must be preceded by a permission
 * check on the server (CLAUDE.md → permissions on the server and with RLS).
 */
function createDb() {
  // prepare: false keeps it compatible with Supabase's connection pooler.
  const client = postgres(envValue("DATABASE_URL"), { prepare: false, max: 5 });
  return drizzle(client, { schema });
}

let db: ReturnType<typeof createDb> | null = null;

export function getDb() {
  db ??= createDb();
  return db;
}

export { schema };
