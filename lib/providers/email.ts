/** Email provider interface — docs/brief.md → Integrations. Templates exist in both languages. */

export const templateIds = [
  "sign_in",
  "board_invite",
  "reminder",
  "reveal",
  "receipt",
  "thank_you",
  "post_edit_link",
  "occasion_draft",
  "payout_held",
  "refund",
  "gift_code",
] as const;

export type TemplateId = (typeof templateIds)[number];

export interface EmailProvider {
  send(input: {
    to: string;
    template: TemplateId;
    locale: "en" | "ar";
    data: Record<string, unknown>;
  }): Promise<{ id: string }>;
}
