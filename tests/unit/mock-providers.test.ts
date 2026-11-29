import { describe, expect, it } from "vitest";
import { mockCatalogue } from "@/lib/providers/mock/gift-catalogue";
import { MockGiftProvider } from "@/lib/providers/mock/gift";
import {
  isLocalPath,
  MockPaymentProvider,
  MOCK_SIGNATURE_HEADER,
  signMockWebhook,
  verifyMockSignature,
} from "@/lib/providers/mock/payment";

describe("MockPaymentProvider", () => {
  const provider = new MockPaymentProvider();

  it("creates a hosted checkout link and a provider reference", async () => {
    const result = await provider.createCheckout({
      boardId: "b",
      contributionId: "c",
      amountFils: 5_000,
      feeFils: 175,
      currency: "AED",
      contributorEmail: "a@example.com",
      locale: "ar",
      successUrl: "/ar/b/slug/pay/done?c=1",
      cancelUrl: "/ar/b/slug/pay",
    });
    expect(result.providerRef).toMatch(/^mockpay_[0-9A-Za-z]+$/);
    expect(result.checkoutUrl).toMatch(new RegExp(`^/ar/dev/checkout/${result.providerRef}\\?`));
  });

  it("accepts correctly signed webhooks and rejects forged or old ones", async () => {
    const body = JSON.stringify({ eventId: "evt_1", type: "payment.succeeded", providerRef: "mockpay_x", contributionId: "c", amountFils: 5_000, feeFils: 175, currency: "AED", occurredAt: new Date().toISOString() });
    const event = await provider.verifyWebhook(body, new Headers({ [MOCK_SIGNATURE_HEADER]: signMockWebhook(body) }));
    expect(event.type).toBe("payment.succeeded");
    expect(event.occurredAt).toBeInstanceOf(Date);

    await expect(provider.verifyWebhook(body, new Headers({ [MOCK_SIGNATURE_HEADER]: signMockWebhook(body, "wrong-secret") }))).rejects.toThrow();
    await expect(provider.verifyWebhook(body.replace("5000", "500000"), new Headers({ [MOCK_SIGNATURE_HEADER]: signMockWebhook(body) }))).rejects.toThrow();
    const old = signMockWebhook(body, undefined, Math.floor(Date.now() / 1000) - 3600);
    expect(() => verifyMockSignature(body, old)).toThrow(/too old/);
    expect(() => verifyMockSignature(body, null)).toThrow();
  });

  it("only redirects to paths on this site", () => {
    expect(isLocalPath("/en/b/x")).toBe(true);
    expect(isLocalPath("https://evil.example")).toBe(false);
    expect(isLocalPath("//evil.example")).toBe(false);
  });
});

describe("MockGiftProvider", () => {
  it("has about 40 cards from AED 50 to AED 2,000 with placeholder brands", () => {
    expect(mockCatalogue).toHaveLength(40);
    expect(Math.min(...mockCatalogue.map((i) => i.minPriceFils))).toBe(5_000);
    expect(Math.max(...mockCatalogue.map((i) => i.minPriceFils))).toBe(200_000);
    expect(new Set(mockCatalogue.map((i) => i.sku)).size).toBe(40);
    for (const item of mockCatalogue) expect(item.maxPriceFils).toBeGreaterThanOrEqual(item.minPriceFils);
  });

  it("lists only cards within budget", async () => {
    const items = await new MockGiftProvider().listCatalogue({ maxPriceFils: 10_000, locale: "en" });
    expect(items.length).toBeGreaterThan(0);
    expect(items.every((i) => i.minPriceFils <= 10_000)).toBe(true);
  });

  it("issues a card within its value range, and refuses amounts outside it", async () => {
    const provider = new MockGiftProvider();
    const ok = await provider.issueGift({ sku: "souq-100", amountFils: 15_000, recipientEmail: "s@example.com", message: "" });
    expect(ok.status).toBe("issued");
    expect(ok.redeemUrl).toMatch(/^\/dev\/redeem\/mockgift_/);
    expect((await provider.issueGift({ sku: "souq-100", amountFils: 5_000, recipientEmail: "s@example.com", message: "" })).status).toBe("failed");
    expect((await provider.issueGift({ sku: "nope", amountFils: 15_000, recipientEmail: "s@example.com", message: "" })).status).toBe("failed");
  });
});
