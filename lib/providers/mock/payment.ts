import { createHmac, timingSafeEqual } from "node:crypto";
import type { PaymentEvent, PaymentProvider } from "../payment";
import { randomBase62 } from "@/lib/security/tokens";
import { appUrl } from "@/lib/env";

/**
 * Mock payment provider (docs/brief.md → Integrations). Behaves like a real
 * payment-link provider:
 * - checkout happens on "their" hosted page (/[locale]/dev/checkout/[ref]) with
 *   Pay, Fail and Cancel buttons; no card details are ever asked for;
 * - the result arrives as a signed webhook to /api/webhooks/payment after 1–3 s;
 * - refunds and payouts succeed immediately.
 * No real money moves.
 */

export const MOCK_SIGNATURE_HEADER = "x-tahnia-mock-signature";
const MAX_AGE_SECONDS = 5 * 60;

/** Without PAYMENT_WEBHOOK_SECRET a fixed development secret is used (mock money only). */
export function mockWebhookSecret(): string {
  return process.env.PAYMENT_WEBHOOK_SECRET || "tahnia-mock-payment-webhook";
}

export function signMockWebhook(body: string, secret = mockWebhookSecret(), timestamp = Math.floor(Date.now() / 1000)) {
  const signature = createHmac("sha256", secret).update(`${timestamp}.${body}`).digest("hex");
  return `t=${timestamp},v1=${signature}`;
}

export class WebhookSignatureError extends Error {
  constructor(message = "Invalid webhook signature") {
    super(message);
    this.name = "WebhookSignatureError";
  }
}

export function verifyMockSignature(body: string, header: string | null, secret = mockWebhookSecret(), now = Date.now()): void {
  const parts = Object.fromEntries((header ?? "").split(",").map((p) => p.split("=") as [string, string]));
  const timestamp = Number(parts.t);
  if (!parts.v1 || !Number.isFinite(timestamp)) throw new WebhookSignatureError();
  if (Math.abs(now / 1000 - timestamp) > MAX_AGE_SECONDS) throw new WebhookSignatureError("Webhook too old");
  const expected = Buffer.from(createHmac("sha256", secret).update(`${timestamp}.${body}`).digest("hex"));
  const given = Buffer.from(parts.v1);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) throw new WebhookSignatureError();
}

/** Only same-site paths are accepted as success/cancel targets (prevents open redirects). */
export function isLocalPath(url: string): boolean {
  return url.startsWith("/") && !url.startsWith("//") && !url.startsWith("/\\");
}

export class MockPaymentProvider implements PaymentProvider {
  async createCheckout(input: Parameters<PaymentProvider["createCheckout"]>[0]) {
    const providerRef = `mockpay_${randomBase62(96)}`;
    const params = new URLSearchParams({
      success: new URL(input.successUrl, appUrl()).pathname + new URL(input.successUrl, appUrl()).search,
      cancel: new URL(input.cancelUrl, appUrl()).pathname + new URL(input.cancelUrl, appUrl()).search,
    });
    return { checkoutUrl: `/${input.locale}/dev/checkout/${providerRef}?${params}`, providerRef };
  }

  async verifyWebhook(rawBody: string, headers: Headers): Promise<PaymentEvent> {
    verifyMockSignature(rawBody, headers.get(MOCK_SIGNATURE_HEADER));
    const body = JSON.parse(rawBody) as Omit<PaymentEvent, "occurredAt" | "raw"> & { occurredAt: string };
    return { ...body, occurredAt: new Date(body.occurredAt), raw: body };
  }

  async refund(providerRef: string, amountFils: number): Promise<{ status: "refunded" | "failed" }> {
    void providerRef;
    return { status: amountFils > 0 ? "refunded" : "failed" };
  }

  async releasePayout(boardId: string, toGiftOrderRef: string): Promise<{ status: "released" | "held" }> {
    void boardId;
    void toGiftOrderRef;
    return { status: "released" };
  }
}
