import { expect, test, type Browser, type Page } from "@playwright/test";

/**
 * M1 main flow (brief → M1 done when): create a board, share it, post from two
 * phones, and see it revealed — in English and Arabic at 360 px.
 *
 * Needs the test database and test sign-in (E2E_TEST_AUTH=1, see README). Skipped otherwise.
 */
const enabled = process.env.E2E_TEST_AUTH === "1";

const copy = {
  en: {
    newBoard: "New board",
    recipient: "Who are you celebrating?",
    recipientEmail: "Their email (optional)",
    save: "Save and preview",
    name: "Your name",
    message: "Message",
    open: "Open",
  },
  ar: {
    newBoard: "لوحة جديدة",
    recipient: "من تحتفلون به؟",
    recipientEmail: "بريده الإلكتروني (اختياري)",
    save: "حفظ ومعاينة",
    name: "اسمك",
    message: "الرسالة",
    open: "افتح",
  },
} as const;

async function phone(browser: Browser): Promise<Page> {
  const context = await browser.newContext({ viewport: { width: 360, height: 780 }, isMobile: true, hasTouch: true });
  return context.newPage();
}

async function expectNoSidewaysScroll(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
}

for (const locale of ["en", "ar"] as const) {
  test.describe(`main flow (${locale})`, () => {
    test.skip(!enabled, "needs E2E_TEST_AUTH=1 and the test database");

    test(`create, share, post from two phones, reveal (${locale})`, async ({ page, browser }) => {
      const t = copy[locale];
      const run = `${locale}-${Date.now()}`;
      const recipientEmail = `recipient-${run}@example.com`;

      // Organiser signs in and creates a board.
      await page.goto(`/dev/test-login?email=organiser-${run}@example.com&next=/${locale}/app`);
      await expect(page.locator("html")).toHaveAttribute("dir", locale === "ar" ? "rtl" : "ltr");
      await page.getByRole("link", { name: t.newBoard }).first().click();
      await page.getByLabel(t.recipient).fill(locale === "ar" ? "سارة المنصوري" : "Sara Al Mansoori");
      await page.getByLabel(t.recipientEmail).fill(recipientEmail);
      await expectNoSidewaysScroll(page);
      await page.getByRole("button", { name: t.save }).click();

      // Preview, then publish to get the share link.
      await page.getByTestId("publish").click();
      await expect(page.getByTestId("board-status")).toBeVisible();
      const boardUrl = (await page.getByTestId("board-link").textContent())!.trim();
      const recipientUrl = (await page.getByTestId("recipient-link").textContent())!.trim();
      const slug = new URL(boardUrl).pathname.split("/").pop()!;
      await expectNoSidewaysScroll(page);

      // Two contributors on their own phones, no accounts.
      const authors = [
        { name: "Omar Khalid", body: "Thank you for four brilliant years, Sara. Good luck!" },
        { name: "فاطمة حسن", body: "سنفتقد ابتسامتك يا سارة. كل التوفيق!" },
      ];
      for (const author of authors) {
        const contributor = await phone(browser);
        await contributor.goto(new URL(boardUrl).pathname.replace(/^\/(en|ar)\//, `/${locale}/`));
        await contributor.getByTestId("add-message").click();
        await contributor.getByLabel(t.name).fill(author.name);
        await contributor.getByRole("textbox", { name: t.message }).fill(author.body);
        await contributor.getByTestId("submit-post").click();
        await expect(contributor).toHaveURL(/posted=1/);
        await expect(contributor.getByText(author.body)).toBeVisible();
        await expectNoSidewaysScroll(contributor);
        await contributor.context().close();
      }

      // The organiser sees who posted.
      await page.reload();
      await expect(page.getByTestId("posts-list").locator("li")).toHaveCount(2);

      // Before the reveal time, the recipient's link shows "Come back on…".
      const recipient = await phone(browser);
      const recipientPath = new URL(recipientUrl).pathname.replace(/^\/(en|ar)\//, `/${locale}/`);
      await recipient.goto(recipientPath);
      await expect(recipient.getByTestId("come-back")).toBeVisible();
      await expect(recipient.getByText(authors[0]!.body)).toHaveCount(0);

      // Jump past the reveal time; opening the link reveals the board.
      await page.request.get(`/dev/time-travel?slug=${slug}`);
      await recipient.goto(recipientPath);
      await recipient.getByTestId("open-board").click();
      await expect(recipient.getByTestId("post-card")).toHaveCount(2);
      for (const author of authors) await expect(recipient.getByText(author.body)).toBeVisible();
      await expectNoSidewaysScroll(recipient);

      // The recipient was emailed their link (test outbox).
      const outbox = (await (await page.request.get("/dev/outbox")).json()) as { to: string; template: string }[];
      expect(outbox.some((e) => e.to === recipientEmail && e.template === "reveal")).toBe(true);
      await recipient.context().close();
    });
  });
}
