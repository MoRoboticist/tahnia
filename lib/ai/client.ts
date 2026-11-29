import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { envValue } from "@/lib/env";

/**
 * The single Anthropic client. Every AI call goes through lib/ai/ (CLAUDE.md):
 * Zod-validated JSON output, a non-AI fallback, and a person always confirms.
 * Features are built in M2.
 */

export const aiModels = {
  /** Setup, writing help, gift suggestions, thank-you drafts. */
  smart: () => envValue("AI_MODEL_SMART"),
  /** Translation, reminders, safety checks. */
  fast: () => envValue("AI_MODEL_FAST"),
} as const;

/** True when an API key is configured. When false, every AI feature uses its fallback. */
export function isAiEnabled(): boolean {
  return Boolean(envValue("ANTHROPIC_API_KEY"));
}

let client: Anthropic | null = null;

export function getAiClient(): Anthropic {
  const apiKey = envValue("ANTHROPIC_API_KEY");
  if (!apiKey) throw new Error("ANTHROPIC_API_KEY is not set; use the non-AI fallback.");
  client ??= new Anthropic({ apiKey, maxRetries: 2, timeout: 20_000 });
  return client;
}
