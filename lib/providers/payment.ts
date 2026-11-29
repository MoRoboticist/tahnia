/**
 * Payment provider interface — docs/brief.md → Integrations.
 * Money is integer fils. Card data never touches our servers: checkout is hosted
 * by the provider, which calls back through /api/webhooks/payment.
 */

export type PaymentEvent = {
  /** Provider's unique event ID, used to process each webhook once only. */
  eventId: string;
  type: "payment.succeeded" | "payment.failed" | "payment.refunded";
  providerRef: string;
  contributionId: string;
  amountFils: number;
  feeFils: number;
  currency: "AED";
  occurredAt: Date;
  /** Raw payload, saved for audit. */
  raw: unknown;
};

export interface PaymentProvider {
  createCheckout(input: {
    boardId: string;
    contributionId: string;
    amountFils: number;
    feeFils: number;
    currency: "AED";
    contributorEmail: string;
    locale: "en" | "ar";
    successUrl: string;
    cancelUrl: string;
  }): Promise<{ checkoutUrl: string; providerRef: string }>;
  verifyWebhook(rawBody: string, headers: Headers): Promise<PaymentEvent>;
  refund(providerRef: string, amountFils: number): Promise<{ status: "refunded" | "failed" }>;
  releasePayout(boardId: string, toGiftOrderRef: string): Promise<{ status: "released" | "held" }>;
}
