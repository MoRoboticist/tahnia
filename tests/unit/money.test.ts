import { describe, expect, it } from "vitest";
import { aedToFils, assertFils, contributorFeeFils, formatAed } from "@/lib/money";

describe("money helpers", () => {
  it("converts whole dirhams to fils", () => {
    expect(aedToFils(50)).toBe(5_000);
    expect(() => aedToFils(10.5)).toThrow(RangeError);
  });

  it("rejects non-integer or negative fils", () => {
    expect(() => assertFils(1.5)).toThrow(RangeError);
    expect(() => assertFils(-1)).toThrow(RangeError);
    expect(() => assertFils(0)).not.toThrow();
  });

  it("charges a flat AED 2 for bank and Aani payments", () => {
    expect(contributorFeeFils(5_000, "bank")).toBe(200);
    expect(contributorFeeFils(100_000, "aani")).toBe(200);
  });

  it("charges 3.5% for card payments, rounded up to the next fil", () => {
    expect(contributorFeeFils(5_000, "card")).toBe(175); // AED 50 → AED 1.75
    expect(contributorFeeFils(1_001, "card")).toBe(36); // 35.035 → 36
    expect(Number.isInteger(contributorFeeFils(3_333, "card"))).toBe(true);
  });

  it("formats AED with Latin digits in both languages", () => {
    expect(formatAed(5_000, "en")).toMatch(/AED\s?50$/);
    expect(formatAed(175, "en")).toMatch(/1\.75/);
    expect(formatAed(5_000, "ar")).toMatch(/50/);
    expect(formatAed(5_000, "ar")).not.toMatch(/[٠-٩]/);
  });
});
