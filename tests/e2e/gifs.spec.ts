import { expect, test } from "@playwright/test";

/**
 * GIFs in messages. GIPHY itself is faked here (our /api/gifs and the GIF images),
 * so the test covers the picker, saving and showing a GIF, not GIPHY's service.
 */
const enabled = process.env.E2E_TEST_AUTH === "1";
const PIXEL = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=", "base64");

for (const locale of ["en", "ar"] as const) {
  test(`pick a GIF and post it (${locale})`, async ({ page }) => {
    test.skip(!enabled, "needs E2E_TEST_AUTH=1 and the test database");
    await page.route("**/api/gifs**", (route) =>
      route.fulfill({
        json: { results: [{ id: "testGif12345", title: "Congrats", previewUrl: "https://i.giphy.com/testGif12345.webp", width: 200, height: 150 }] },
      }),
    );
    await page.route("https://i.giphy.com/**", (route) => route.fulfill({ body: PIXEL, contentType: "image/png" }));

    // An organiser publishes a board.
    await page.goto(`/dev/test-login?email=gif-${locale}-${Date.now()}@example.com&next=/${locale}/app/new`);
    await page.locator("#recipientName").fill("Sara");
    await page.getByTestId("board-save").click();
    await page.getByTestId("publish").click();
    const boardPath = new URL((await page.getByTestId("board-link").textContent())!.trim()).pathname.replace(/^\/(en|ar)\//, `/${locale}/`);

    // A contributor adds a GIF.
    await page.goto(boardPath);
    await page.getByTestId("add-message").click();
    await page.locator("#authorName").fill("Omar");
    await page.getByTestId("add-gif").click();
    await page.getByTestId("gif-picker").getByRole("button", { name: "Congrats" }).click();
    await expect(page.getByTestId("gif-picker")).toHaveCount(0);
    await page.getByTestId("submit-post").click();
    await expect(page).toHaveURL(/posted=1/);
    await expect(page.getByTestId("post-card").locator('img[src="https://i.giphy.com/testGif12345.webp"]')).toBeVisible();
  });
}
