import { expect, test, type Page } from "@playwright/test";

async function expectNoHorizontalScroll(page: Page) {
  const { scrollWidth, clientWidth } = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  expect(scrollWidth).toBeLessThanOrEqual(clientWidth);
}

test.describe("home page at 360 px", () => {
  test("English is left-to-right", async ({ page }) => {
    await page.goto("/en");
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(page.locator("html")).toHaveAttribute("dir", "ltr");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Celebrate someone, together");
    await expect(page.getByRole("link", { name: "Create a board" })).toBeVisible();
    expect(page.viewportSize()?.width).toBe(360);
    await expectNoHorizontalScroll(page);
  });

  test("Arabic is right-to-left", async ({ page }) => {
    await page.goto("/ar");
    await expect(page.locator("html")).toHaveAttribute("lang", "ar");
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("احتفلوا بزميلكم معاً");

    // The layout really is mirrored: computed direction is rtl and the logo sits on the right.
    expect(await page.evaluate(() => getComputedStyle(document.body).direction)).toBe("rtl");
    const logo = await page.getByTestId("logo-mark").boundingBox();
    expect(logo).not.toBeNull();
    expect(logo!.x).toBeGreaterThan(360 / 2);

    expect(page.viewportSize()?.width).toBe(360);
    await expectNoHorizontalScroll(page);
  });

  test("the language switch moves between English and Arabic", async ({ page }) => {
    await page.goto("/en");
    await page.getByTestId("language-switch").click();
    await expect(page).toHaveURL(/\/ar$/);
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
    await page.getByTestId("language-switch").click();
    await expect(page).toHaveURL(/\/en$/);
    await expect(page.locator("html")).toHaveAttribute("dir", "ltr");
  });

  test("the root URL redirects to a language", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveURL(/\/(en|ar)$/);
  });
});

test.describe("My boards needs sign-in", () => {
  for (const locale of ["en", "ar"] as const) {
    test(`/${locale}/app sends signed-out visitors to sign in`, async ({ page }) => {
      await page.goto(`/${locale}/app`);
      await expect(page).toHaveURL(new RegExp(`/${locale}/signin\\?next=`));
      await expect(page.locator("html")).toHaveAttribute("dir", locale === "ar" ? "rtl" : "ltr");
      await expect(page.getByRole("button", { name: locale === "ar" ? "المتابعة بالبريد الإلكتروني" : "Continue with email" })).toBeVisible();
      await expectNoHorizontalScroll(page);
    });
  }
});
