import { describe, expect, it } from "vitest";
import { generateBoardSlug, generateToken, hashToken, randomBase62 } from "@/lib/security/tokens";

describe("tokens", () => {
  it("makes board slugs of at least 10 base62 characters with ≥128 bits", () => {
    const slug = generateBoardSlug();
    expect(slug).toMatch(/^[0-9A-Za-z]+$/);
    expect(slug.length).toBeGreaterThanOrEqual(10);
    expect(slug.length * Math.log2(62)).toBeGreaterThanOrEqual(128);
  });

  it("does not repeat", () => {
    const seen = new Set(Array.from({ length: 1000 }, () => generateBoardSlug()));
    expect(seen.size).toBe(1000);
  });

  it("respects a requested strength", () => {
    expect(randomBase62(256).length).toBe(Math.ceil(256 / Math.log2(62)));
    expect(generateToken().length).toBeGreaterThan(generateBoardSlug().length);
  });

  it("hashes tokens deterministically", () => {
    expect(hashToken("abc")).toBe(hashToken("abc"));
    expect(hashToken("abc")).not.toBe("abc");
    expect(hashToken("abc")).toHaveLength(64);
  });
});
