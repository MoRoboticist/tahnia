import type { GiftItem, GiftProvider } from "../gift";
import { NotImplementedYetError } from "./not-yet";

/**
 * Mock gift provider. Full behaviour arrives in M3: about 40 seeded UAE e-gift
 * cards (AED 50–2,000, placeholder brands) and a fake redeem page.
 */
export class MockGiftProvider implements GiftProvider {
  async listCatalogue(): Promise<GiftItem[]> {
    throw new NotImplementedYetError("MockGiftProvider.listCatalogue", "M3");
  }
  async issueGift(): Promise<{ providerRef: string; status: "issued" | "pending" | "failed"; redeemUrl?: string }> {
    throw new NotImplementedYetError("MockGiftProvider.issueGift", "M3");
  }
}
