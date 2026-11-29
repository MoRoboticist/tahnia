/**
 * pnpm db:migrate — applies the SQL migrations in ./drizzle to DATABASE_URL.
 * Includes the generated tables and the hand-written security migration
 * (row-level security, policies, triggers).
 */
import { config } from "dotenv";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";

config({ path: ".env.local", quiet: true });

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set. Copy .env.example to .env.local and fill it in.");
  const client = postgres(url, { max: 1, prepare: false, onnotice: () => {} });
  try {
    await migrate(drizzle(client), { migrationsFolder: "./drizzle" });
    console.log("✓ Migrations applied");
  } finally {
    await client.end();
  }
}

/** Explain the most common setup mistakes in plain words. Never prints the connection string. */
function hint(message: string): string | null {
  if (/password authentication failed|SASL|Tenant or user not found/i.test(message))
    return "The database password or user in DATABASE_URL is wrong. Copy the Session pooler string again and replace [YOUR-PASSWORD] (including the brackets).";
  if (/ENOTFOUND|getaddrinfo/i.test(message))
    return "The host in DATABASE_URL can't be found. Use the Session pooler string (…pooler.supabase.com:5432).";
  if (/ENETUNREACH|EHOSTUNREACH|ECONNREFUSED|timeout/i.test(message))
    return "Couldn't reach the database. Use the Session pooler string (port 5432), not the Direct connection.";
  if (/Invalid URL|invalid connection/i.test(message))
    return "DATABASE_URL isn't a valid connection string. Passwords with symbols like @ # / ? % break it: reset the password to letters and numbers.";
  return null;
}

main().catch((err) => {
  // Drizzle wraps the driver's error; the useful reason is in `cause`.
  const cause = err instanceof Error && err.cause instanceof Error ? err.cause : null;
  const message = cause?.message ?? (err instanceof Error ? err.message : String(err));
  console.error("✗ Migration failed:", err instanceof Error ? err.message : err);
  if (cause) console.error("  Reason:", cause.message);
  const advice = hint(message);
  if (advice) console.error("  What to do:", advice);
  process.exit(1);
});
