import type { GiftItem, GiftProvider } from "../gift";
import { randomBase62 } from "@/lib/security/tokens";
import { mockCatalogue } from "./gift-catalogue";

/**
 * Mock gift provider: the seeded catalogue and instant issuing with a fake
 * redeem page at /[locale]/dev/redeem/[ref]. No real gift cards.
 */
export class MockGiftProvider implements GiftProvider {
  async listCatalogue(filter: { maxPriceFils: number; locale: "en" | "ar" }): Promise<GiftItem[]> {
    return mockCatalogue.filter((item) => item.minPriceFils <= filter.maxPriceFils);
  }

  async issueGift(input: Parameters<GiftProvider["issueGift"]>[0]) {
    const item = mockCatalogue.find((i) => i.sku === input.sku);
    if (!item || input.amountFils < item.minPriceFils || input.amountFils > item.maxPriceFils) {
      return { providerRef: "", status: "failed" as const };
    }
    const providerRef = `mockgift_${randomBase62(96)}`;
    return { providerRef, status: "issued" as const, redeemUrl: `/dev/redeem/${providerRef}` };
  }
}
