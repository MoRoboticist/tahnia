import { expect, test, type Browser, type Page } from "@playwright/test";

/**
 * M3 main flow (brief → M3 done when): a full board from contribution to gift
 * reveal works end to end, and cancelling refunds everyone. Mock providers only.
 */
const enabled = process.env.E2E_TEST_AUTH === "1";

const copy = {
  en: { recipient: "Who are you celebrating?", recipientEmail: "Their email (optional)", name: "Your name", email: "Your email", card: "Card", aani: "Aani or bank transfer" },
  ar: { recipient: "من تحتفلون به؟", recipientEmail: "بريده الإلكتروني (اختياري)", name: "اسمك", email: "بريدك الإلكتروني", card: "بطاقة", aani: "آني أو تحويل بنكي" },
} as const;

type Outbox = { to: string; template: string; text: string }[];

async function phone(browser: Browser): Promise<Page> {
  const context = await browser.newContext({ viewport: { width: 360, height: 780 }, isMobile: true, hasTouch: true });
  return context.newPage();
}

async function noSideways(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
}

async function createPotBoard(page: Page, locale: "en" | "ar", run: string, recipientEmail: string) {
  const t = copy[locale];
  await page.goto(`/dev/test-login?email=organiser-${run}@example.com&age_hours=48&next=/${locale}/app/new`);
  await page.getByLabel(t.recipient).fill("Sara Al Mansoori");
  await page.getByLabel(t.recipientEmail).fill(recipientEmail);
  await page.getByTestId("gift-pot-toggle").check();
  await page.locator("#suggestedAed").fill("50");
  await page.locator("#targetAed").fill("200");
  await page.getByTestId("board-save").click();
  await page.getByTestId("publish").click();
  const boardUrl = (await page.getByTestId("board-link").textContent())!.trim();
  const recipientUrl = (await page.getByTestId("recipient-link").textContent())!.trim();
  const toLocale = (u: string) => new URL(u).pathname.replace(/^\/(en|ar)\//, `/${locale}/`);
  return { boardPath: toLocale(boardUrl), recipientPath: toLocale(recipientUrl), slug: new URL(boardUrl).pathname.split("/").pop()!, managePath: new URL(page.url()).pathname };
}

async function chipIn(page: Page, locale: "en" | "ar", boardPath: string, who: { name: string; email: string; aed: string; method: "card" | "aani"; outcome: "pay" | "fail" }) {
  const t = copy[locale];
  await page.goto(boardPath);
  await expect(page.getByTestId("pot-card")).toBeVisible();
  await page.getByTestId("chip-in").click();
  await page.locator("#amountAed").fill(who.aed);
  await page.getByRole("radio", { name: new RegExp(who.method === "card" ? t.card : t.aani) }).check();
  await expect(page.getByTestId("fee-summary")).toBeVisible(); // fee shown before paying
  await page.getByLabel(t.name).fill(who.name);
  await page.getByLabel(t.email).fill(who.email);
  await noSideways(page);
  await page.getByTestId("pay-submit").click();
  await page.getByTestId(`mock-${who.outcome}`).click(); // the provider's hosted page
  await expect(page.getByTestId(who.outcome === "pay" ? "payment-succeeded" : "payment-failed")).toBeVisible({ timeout: 30_000 });
}

for (const locale of ["en", "ar"] as const) {
  test.describe(`gift pot (${locale})`, () => {
    test.skip(!enabled, "needs E2E_TEST_AUTH=1 and the test database");
    test.setTimeout(120_000);

    test(`chip in, choose the gift, reveal it with an email code (${locale})`, async ({ page, browser }) => {
      const run = `${locale}-${Date.now()}`;
      const recipientEmail = `recipient-${run}@example.com`;
      const board = await createPotBoard(page, locale, run, recipientEmail);

      const omar = await phone(browser);
      await chipIn(omar, locale, board.boardPath, { name: "Omar", email: `omar-${run}@example.com`, aed: "50", method: "card", outcome: "pay" });
      const layla = await phone(browser);
      await chipIn(layla, locale, board.boardPath, { name: "Layla", email: `layla-${run}@example.com`, aed: "100", method: "aani", outcome: "fail" });
      await chipIn(layla, locale, board.boardPath, { name: "Layla", email: `layla-${run}@example.com`, aed: "100", method: "aani", outcome: "pay" });

      // Everyone sees the pot total (not individual amounts) while contributing.
      await layla.goto(board.boardPath);
      await expect(layla.getByTestId("pot-total")).toContainText("150");
      await layla.goto(`${board.boardPath}/post`);
      await expect(layla.getByTestId("pot-card")).toBeVisible();

      // Receipts went out.
      const outbox = (await (await page.request.get("/dev/outbox")).json()) as Outbox;
      expect(outbox.filter((e) => e.template === "receipt" && e.to.endsWith(`${run}@example.com`))).toHaveLength(2);

      // Organiser: total, paid yes/no without amounts; close and choose the gift.
      await page.goto(board.managePath);
      await expect(page.getByTestId("manage-pot-total")).toContainText("150");
      page.once("dialog", (d) => d.accept());
      await page.getByRole("button", { name: locale === "ar" ? "أغلق الرسائل الآن" : "Close messages now" }).click();
      await page.getByTestId("open-gift-chooser").click();
      await expect(page).toHaveURL(/\/gift$/);
      page.once("dialog", (d) => d.accept());
      await page.locator('[data-testid^="choose-"]').first().click();
      await expect(page).toHaveURL(/[?&]gift=issued/, { timeout: 30_000 });
      await expect(page.getByTestId("gift-status")).toBeVisible();

      // Reveal: the gift shows only after the recipient confirms their email.
      await page.request.get(`/dev/time-travel?slug=${board.slug}`);
      const recipient = await phone(browser);
      await recipient.goto(board.recipientPath);
      await recipient.getByTestId("open-board").click();
      await recipient.getByTestId("send-gift-code").click();
      await expect(recipient.getByTestId("verify-gift-code")).toBeVisible();
      const mails = (await (await page.request.get("/dev/outbox")).json()) as Outbox;
      const code = mails.find((e) => e.to === recipientEmail && e.template === "gift_code")!.text.match(/\b\d{6}\b/)![0];
      await recipient.locator("#gift-code").fill(code);
      await recipient.getByTestId("verify-gift-code").click();
      await expect(recipient.getByTestId("gift-unlocked")).toContainText("150", { timeout: 15_000 });
      // Still unlocked in this browser after reopening the link.
      await recipient.reload();
      await recipient.getByTestId("open-board").click();
      await expect(recipient.getByTestId("gift-unlocked")).toContainText("150");
      await noSideways(recipient);
    });

    test(`cancelling a board refunds everyone (${locale})`, async ({ page, browser }) => {
      const run = `${locale}-cancel-${Date.now()}`;
      const board = await createPotBoard(page, locale, run, `r-${run}@example.com`);
      const omar = await phone(browser);
      await chipIn(omar, locale, board.boardPath, { name: "Omar", email: `omar-${run}@example.com`, aed: "60", method: "card", outcome: "pay" });

      await page.goto(board.managePath);
      page.once("dialog", (d) => d.accept());
      await page.getByRole("button", { name: locale === "ar" ? "إلغاء اللوحة" : "Cancel board" }).click();
      await expect(page.getByTestId("board-status")).toHaveText(locale === "ar" ? "ملغاة" : "Cancelled");
      const outbox = (await (await page.request.get("/dev/outbox")).json()) as Outbox;
      expect(outbox.some((e) => e.template === "refund" && e.to === `omar-${run}@example.com`)).toBe(true);
    });
  });
}
