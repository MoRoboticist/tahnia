import { z } from "zod";

/**
 * Environment variables (docs/brief.md → Integrations … environment variables).
 * Validated lazily so pages that don't need a service (e.g. the landing page in
 * CI) still render when that service isn't configured.
 */

const serverSchema = z.object({
  NEXT_PUBLIC_APP_URL: z.url().default("http://localhost:3000"),
  NEXT_PUBLIC_SUPABASE_URL: z.url(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(1),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1),
  DATABASE_URL: z.string().min(1),
  ANTHROPIC_API_KEY: z.string().optional(),
  AI_MODEL_SMART: z.string().default("claude-sonnet-5-5"),
  AI_MODEL_FAST: z.string().default("claude-haiku-5-5"),
  PAYMENT_PROVIDER: z.enum(["mock", "ziina", "stripe"]).default("mock"),
  GIFT_PROVIDER: z.enum(["mock", "yougotagift"]).default("mock"),
  RESEND_API_KEY: z.string().optional(),
  EMAIL_FROM: z.string().default("Tahnia <hello@tahnia.com>"),
  INNGEST_EVENT_KEY: z.string().optional(),
  INNGEST_SIGNING_KEY: z.string().optional(),
  SENTRY_DSN: z.string().optional(),
  NEXT_PUBLIC_POSTHOG_KEY: z.string().optional(),
  PAYMENT_WEBHOOK_SECRET: z.string().optional(),
  GIFT_WEBHOOK_SECRET: z.string().optional(),
});

export type ServerEnv = z.infer<typeof serverSchema>;

/** Treat empty strings in .env files as "not set". */
function clean(source: Record<string, string | undefined>) {
  return Object.fromEntries(Object.entries(source).filter(([, v]) => v !== undefined && v !== ""));
}

/** Pick a single variable with defaults applied, without requiring the rest. */
export function envValue<K extends keyof ServerEnv>(key: K): ServerEnv[K] {
  const field = serverSchema.shape[key];
  return field.parse(clean(process.env)[key]) as ServerEnv[K];
}

/** Supabase public settings. Must use literal process.env access so Next can inline them. */
export function supabasePublicEnv(): { url: string; anonKey: string } | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) return null;
  return { url, anonKey };
}

export function appUrl(): string {
  return (process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").replace(/\/$/, "");
}
