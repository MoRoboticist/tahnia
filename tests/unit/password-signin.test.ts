import { afterEach, describe, expect, it, vi } from "vitest";
import { passwordSignInEnabled } from "@/lib/auth/password-signin";

afterEach(() => vi.unstubAllEnvs());

describe("password sign-in for test accounts", () => {
  it("is off unless ENABLE_PASSWORD_SIGNIN=1", () => {
    vi.stubEnv("ENABLE_PASSWORD_SIGNIN", "");
    expect(passwordSignInEnabled()).toBe(false);
    vi.stubEnv("ENABLE_PASSWORD_SIGNIN", "true");
    expect(passwordSignInEnabled()).toBe(false);
    vi.stubEnv("ENABLE_PASSWORD_SIGNIN", "1");
    expect(passwordSignInEnabled()).toBe(true);
  });
});
