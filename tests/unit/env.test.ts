import { afterEach, describe, expect, it, vi } from "vitest";
import { appUrl, originFromHeaders } from "@/lib/env";

afterEach(() => vi.unstubAllEnvs());

describe("originFromHeaders", () => {
  it("uses the forwarded host and protocol (Vercel)", () => {
    const h = new Headers({ "x-forwarded-host": "tahnia-abc.vercel.app", "x-forwarded-proto": "https" });
    expect(originFromHeaders(h)).toBe("https://tahnia-abc.vercel.app");
  });

  it("uses http for localhost", () => {
    expect(originFromHeaders(new Headers({ host: "localhost:3000" }))).toBe("http://localhost:3000");
  });

  it("falls back to the configured app URL", () => {
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://tahnia.example/");
    expect(originFromHeaders(new Headers())).toBe("https://tahnia.example");
  });
});

describe("appUrl", () => {
  it("prefers NEXT_PUBLIC_APP_URL, then Vercel's production domain", () => {
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "");
    vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", "tahnia.vercel.app");
    expect(appUrl()).toBe("https://tahnia.vercel.app");
  });
});
