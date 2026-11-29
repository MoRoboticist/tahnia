import "server-only";
import { randomBase62 } from "@/lib/security/tokens";
import { signMockWebhook, MOCK_SIGNATURE_HEADER } from "./payment";

/**
 * What the mock "payment provider" does after the checkout page: wait 1–3 seconds,
 * then POST a signed webhook to our own endpoint, exactly like a real provider.
 */
export async function sendMockPaymentWebhook(
  origin: string,
  input: { type: "payment.succeeded" | "payment.failed"; providerRef: string; contributionId: string; amountFils: number; feeFils: number },
) {
  await new Promise((r) => setTimeout(r, 1000 + Math.floor(Math.random() * 2000)));
  const body = JSON.stringify({ eventId: `evt_${randomBase62(96)}`, currency: "AED", occurredAt: new Date().toISOString(), ...input });
  const res = await fetch(`${origin}/api/webhooks/payment`, {
    method: "POST",
    headers: { "Content-Type": "application/json", [MOCK_SIGNATURE_HEADER]: signMockWebhook(body) },
    body,
  });
  if (!res.ok) console.error("mock payment webhook failed", res.status, await res.text());
}
