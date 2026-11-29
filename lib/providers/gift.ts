/** Gift provider interface — docs/brief.md → Integrations. Prices in integer fils. */

export type GiftItem = {
  sku: string;
  title: string;
  brand: string;
  description: string;
  /** Fixed-price cards have equal min and max. */
  minPriceFils: number;
  maxPriceFils: number;
  imageUrl: string;
  category: string;
  /** Used for the "3 most popular in-budget items" AI fallback. */
  popularity: number;
};

export interface GiftProvider {
  listCatalogue(filter: { maxPriceFils: number; locale: "en" | "ar" }): Promise<GiftItem[]>;
  issueGift(input: {
    sku: string;
    amountFils: number;
    recipientEmail: string;
    message: string;
  }): Promise<{ providerRef: string; status: "issued" | "pending" | "failed"; redeemUrl?: string }>;
}
