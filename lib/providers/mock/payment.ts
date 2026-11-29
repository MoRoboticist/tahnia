import type { PaymentEvent, PaymentProvider } from "../payment";
import { NotImplementedYetError } from "./not-yet";

/**
 * Mock payment provider. Full behaviour arrives in M3: a fake checkout at
 * /dev/checkout with Pay / Fail / Cancel, and webhooks sent after a 1–3 s delay.
 */
export class MockPaymentProvider implements PaymentProvider {
  async createCheckout(): Promise<{ checkoutUrl: string; providerRef: string }> {
    throw new NotImplementedYetError("MockPaymentProvider.createCheckout", "M3");
  }
  async verifyWebhook(): Promise<PaymentEvent> {
    throw new NotImplementedYetError("MockPaymentProvider.verifyWebhook", "M3");
  }
  async refund(): Promise<{ status: "refunded" | "failed" }> {
    throw new NotImplementedYetError("MockPaymentProvider.refund", "M3");
  }
  async releasePayout(): Promise<{ status: "released" | "held" }> {
    throw new NotImplementedYetError("MockPaymentProvider.releasePayout", "M3");
  }
}
