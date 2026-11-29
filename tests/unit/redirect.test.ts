import { describe, expect, it } from "vitest";
import { safeNextPath } from "@/lib/auth/redirect";

describe("safeNextPath", () => {
  it("keeps paths on this site", () => {
    expect(safeNextPath("/ar/app", "ar")).toBe("/ar/app");
  });

  it("falls back to My boards in the right language", () => {
    expect(safeNextPath(null, "ar")).toBe("/ar/app");
    expect(safeNextPath(undefined)).toBe("/en/app");
  });

  it("blocks open redirects", () => {
    expect(safeNextPath("https://evil.example", "en")).toBe("/en/app");
    expect(safeNextPath("//evil.example", "en")).toBe("/en/app");
    expect(safeNextPath("/\\evil.example", "en")).toBe("/en/app");
  });
});
