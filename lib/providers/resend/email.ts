import type { EmailProvider } from "../email";
import { renderEmail } from "@/lib/email/templates";

/** Sends through Resend's HTTP API (https://resend.com/docs/api-reference/emails/send-email). */
export class ResendEmailProvider implements EmailProvider {
  constructor(
    private readonly apiKey: string,
    private readonly from: string,
  ) {}

  async send(input: Parameters<EmailProvider["send"]>[0]): Promise<{ id: string }> {
    const rendered = renderEmail(input.template, input.locale, input.data as Record<string, string | number>);
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${this.apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: this.from, to: [input.to], subject: rendered.subject, html: rendered.html, text: rendered.text }),
    });
    if (!res.ok) throw new Error(`Resend failed (${res.status}): ${await res.text()}`);
    const body = (await res.json()) as { id: string };
    return { id: body.id };
  }
}
