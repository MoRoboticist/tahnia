import type { EmailProvider } from "../email";
import { renderEmail } from "@/lib/email/templates";

export type OutboxEntry = { id: string; to: string; template: string; locale: "en" | "ar"; subject: string; text: string; sentAt: string };

// Kept on globalThis so it survives hot reloads in development.
const store = globalThis as unknown as { __tahniaOutbox?: OutboxEntry[] };

/** Test outbox: emails are rendered and kept in memory (and logged) instead of being sent. */
export function outbox(): OutboxEntry[] {
  store.__tahniaOutbox ??= [];
  return store.__tahniaOutbox;
}

/** Used when RESEND_API_KEY isn't set (development, CI, or before email is set up). */
export class MockEmailProvider implements EmailProvider {
  async send(input: Parameters<EmailProvider["send"]>[0]): Promise<{ id: string }> {
    const rendered = renderEmail(input.template, input.locale, input.data as Record<string, string | number>);
    const entry: OutboxEntry = {
      id: `mock_${crypto.randomUUID()}`,
      to: input.to,
      template: input.template,
      locale: input.locale,
      subject: rendered.subject,
      text: rendered.text,
      sentAt: new Date().toISOString(),
    };
    const box = outbox();
    box.unshift(entry);
    box.length = Math.min(box.length, 100);
    console.info(`[email:mock] ${input.template} → ${input.to}: ${rendered.subject}`);
    return { id: entry.id };
  }
}
