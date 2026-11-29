import "server-only";
import { and, eq, sql } from "drizzle-orm";
import { getDb, schema as t } from "@/lib/db/client";
import { appUrl } from "@/lib/env";
import { getEmailProvider } from "@/lib/providers";
import type { Board } from "@/lib/boards/service";
import type { Post } from "@/lib/posts/service";
import { formatAed } from "@/lib/money";

/** Email to a contributor with a link to edit their post from any device. */
export async function sendPostEditLink(input: { board: Board; post: Post; authorKey: string; locale: "en" | "ar" }) {
  const { board, post, authorKey, locale } = input;
  if (!post.authorEmail) return;
  const url = `${appUrl()}/${locale}/b/${board.slug}/claim?post=${post.id}&k=${authorKey}`;
  try {
    await getEmailProvider().send({
      to: post.authorEmail,
      template: "post_edit_link",
      locale,
      data: { name: board.recipientName, title: board.title, url },
    });
  } catch (e) {
    // A failed confirmation email shouldn't lose the post.
    console.error("post_edit_link email failed", e instanceof Error ? e.message : e);
  }
}

/**
 * The recipient's email at the reveal time (brief → US-08), sent once per board.
 * Called whenever a board moves to "revealed", whether by the scheduled job or
 * because someone opened the board after the reveal time.
 */
export async function sendRevealEmail(board: Board) {
  if (!board.recipientEmail || !board.recipientToken) return;
  const db = getDb();

  // Claim the send first: a unique index (audit_log_once_key) lets only one caller win.
  const claimed = await db
    .insert(t.auditLog)
    .values({ action: "email.reveal_sent", entity: "board", entityId: board.id, reason: "schedule" })
    .onConflictDoNothing()
    .returning({ id: t.auditLog.id });
  if (claimed.length === 0) return;

  const [organiser] = await db.select({ name: t.users.name, email: t.users.email }).from(t.users).where(eq(t.users.id, board.organiserId));
  const [{ n } = { n: 0 }] = await db
    .select({ n: sql<number>`count(distinct ${t.posts.authorName})::int` })
    .from(t.posts)
    .where(and(eq(t.posts.boardId, board.id), eq(t.posts.moderationStatus, "approved")));

  try {
    await getEmailProvider().send({
      to: board.recipientEmail,
      template: "reveal",
      locale: board.locale,
      data: {
        organiser: organiser?.name || organiser?.email.split("@")[0] || "",
        title: board.title,
        count: n,
        url: `${appUrl()}/${board.locale}/r/${board.recipientToken}`,
      },
    });
  } catch (e) {
    console.error("reveal email failed", e instanceof Error ? e.message : e);
  }
}

/** Claim a once-only email (unique audit_log_once_key). Returns false if it was already sent. */
async function claimOnce(action: string, entity: string, entityId: string) {
  const claimed = await getDb()
    .insert(t.auditLog)
    .values({ action, entity, entityId })
    .onConflictDoNothing()
    .returning({ id: t.auditLog.id });
  return claimed.length > 0;
}

async function contributionWithBoard(contributionId: string) {
  const [row] = await getDb()
    .select({ c: t.contributions, board: t.boards })
    .from(t.contributions)
    .innerJoin(t.boards, eq(t.boards.id, t.contributions.boardId))
    .where(eq(t.contributions.id, contributionId));
  return row ?? null;
}

/** US-05: emailed receipt after a successful payment (once). */
export async function sendReceiptEmail(contributionId: string) {
  const row = await contributionWithBoard(contributionId);
  if (!row || !(await claimOnce("email.receipt_sent", "contribution", contributionId))) return;
  const { c, board } = row;
  try {
    await getEmailProvider().send({
      to: c.contributorEmail,
      template: "receipt",
      locale: c.locale,
      data: {
        title: board.title,
        amount: formatAed(c.amountFils, c.locale),
        fee: formatAed(c.feeFils, c.locale),
        total: formatAed(c.amountFils + c.feeFils, c.locale),
        url: `${appUrl()}/${c.locale}/b/${board.slug}`,
      },
    });
  } catch (e) {
    console.error("receipt email failed", e instanceof Error ? e.message : e);
  }
}

/** Refund notice when a board is cancelled (once). */
export async function sendRefundEmail(contributionId: string) {
  const row = await contributionWithBoard(contributionId);
  if (!row || !(await claimOnce("email.refund_sent", "contribution", contributionId))) return;
  const { c, board } = row;
  try {
    await getEmailProvider().send({
      to: c.contributorEmail,
      template: "refund",
      locale: c.locale,
      data: { title: board.title, total: formatAed(c.amountFils + c.feeFils, c.locale), url: `${appUrl()}/${c.locale}` },
    });
  } catch (e) {
    console.error("refund email failed", e instanceof Error ? e.message : e);
  }
}

/** US-08: one-time code so only the recipient sees their gift card details. */
export async function sendGiftCodeEmail(board: Board, code: string) {
  if (!board.recipientEmail || !board.recipientToken) return;
  try {
    await getEmailProvider().send({
      to: board.recipientEmail,
      template: "gift_code",
      locale: board.locale,
      data: { code, title: board.title, url: `${appUrl()}/${board.locale}/r/${board.recipientToken}` },
    });
  } catch (e) {
    console.error("gift code email failed", e instanceof Error ? e.message : e);
  }
}
