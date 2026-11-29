import "server-only";
import { envValue } from "@/lib/env";
import type { EmailProvider } from "./email";
import type { GiftProvider } from "./gift";
import type { PaymentProvider } from "./payment";
import { MockEmailProvider } from "./mock/email";
import { MockGiftProvider } from "./mock/gift";
import { MockPaymentProvider } from "./mock/payment";
import { ResendEmailProvider } from "./resend/email";

export type { EmailProvider, GiftProvider, PaymentProvider };

/**
 * Pick providers from environment variables. Mocks are the default. Swapping in a
 * real partner is one new class plus one case here (docs/brief.md → Integrations).
 */
export function getPaymentProvider(): PaymentProvider {
  const name = envValue("PAYMENT_PROVIDER");
  switch (name) {
    case "mock":
      return new MockPaymentProvider();
    default:
      throw new Error(`Payment provider "${name}" isn't built yet (planned for M5).`);
  }
}

export function getGiftProvider(): GiftProvider {
  const name = envValue("GIFT_PROVIDER");
  switch (name) {
    case "mock":
      return new MockGiftProvider();
    default:
      throw new Error(`Gift provider "${name}" isn't built yet (planned for M5).`);
  }
}

/** Resend when RESEND_API_KEY is set; otherwise the test outbox (nothing is sent). */
export function getEmailProvider(): EmailProvider {
  const key = envValue("RESEND_API_KEY");
  if (key) return new ResendEmailProvider(key, envValue("EMAIL_FROM"));
  return new MockEmailProvider();
}
