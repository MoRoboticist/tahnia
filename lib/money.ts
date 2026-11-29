import { rules } from "@/lib/config/rules";

/**
 * Money helpers. All amounts are integer fils (AED × 100). Never floats.
 */

export type Fils = number;
export type PaymentMethod = "card" | "bank" | "aani";

export function assertFils(value: number): asserts value is Fils {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new RangeError(`Expected a non-negative integer amount in fils, got ${value}`);
  }
}

/** Whole dirhams to fils. Accepts integers only (amount entry is in whole AED). */
export function aedToFils(aed: number): Fils {
  if (!Number.isSafeInteger(aed)) throw new RangeError(`Expected whole dirhams, got ${aed}`);
  return aed * 100;
}

/** Contributor fee for a payment, rounded up to the next fil. */
export function contributorFeeFils(amountFils: Fils, method: PaymentMethod): Fils {
  assertFils(amountFils);
  if (method === "card") {
    return Math.ceil((amountFils * rules.fees.cardBasisPoints) / 10_000);
  }
  return rules.fees.bankOrAaniFlatFils;
}

/** Format fils for display, e.g. 5000 → "AED 50" (en) or "50 د.إ.‏" (ar). Latin digits by default. */
export function formatAed(amountFils: Fils, locale: "en" | "ar"): string {
  assertFils(amountFils);
  const hasFils = amountFils % 100 !== 0;
  return new Intl.NumberFormat(locale === "ar" ? "ar-AE-u-nu-latn" : "en-AE", {
    style: "currency",
    currency: rules.currency,
    minimumFractionDigits: hasFils ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(amountFils / 100);
}
