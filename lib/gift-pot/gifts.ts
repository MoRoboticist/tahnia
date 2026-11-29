import "server-only";
import { and, eq, inArray, lt, sql } from "drizzle-orm";
import { createHash, randomInt, timingSafeEqual } from "node:crypto";
import { getDb, schema as t } from "@/lib/db/client";
import { rules } from "@/lib/config/rules";
import { getGiftProvider, getPaymentProvider } from "@/lib/providers";
import type { GiftItem } from "@/lib/providers/gift";
import { generateToken, hashToken } from "@/lib/security/tokens";
import { assertMove } from "@/lib/boards/status";
import { audit, getBoardForOrganiser, type Board } from "@/lib/boards/service";
import { getPotSummary } from "./service";
import { giftCardValueFils, leftoverFils, payoutHoldReasons, potLimitFils, type PayoutHoldReason } from "./rules";

/**
 * Choosing and issuing the gift (US-07, US-12) and showing it to the recipient
 * after they confirm their email with a one-time code (US-08).
 */

export type GiftChoice = GiftItem & { cardValueFils: number; leftoverFils: number; reason: "popular" };
export type GiftOrder = typeof t.giftOrders.$inferSelect;

function priced(item: GiftItem, totalFils: number): GiftChoice {
  const cardValueFils = Math.min(giftCardValueFils(totalFils, item.minPriceFils), item.maxPriceFils);
  return { ...item, cardValueFils, leftoverFils: leftoverFils(totalFils, cardValueFils), reason: "popular" };
}

/**
 * Three suggestions that fit the pot, plus the full in-budget catalogue.
 * Until the AI suggestions arrive (M2), suggestions are the brief's fallback:
 * the 3 most popular in-budget items.
 */
export async function giftOptionsFor(board: Board) {
  const pot = await getPotSummary(board);
  const catalogue = (await getGiftProvider().listCatalogue({ maxPriceFils: pot.totalFils, locale: board.locale }))
    .sort((a, b) => b.popularity - a.popularity)
    .map((item) => priced(item, pot.totalFils));
  return { pot, suggestions: catalogue.slice(0, rules.ai.giftSuggestions), catalogue };
}

export async function getGiftOrder(boardId: string): Promise<GiftOrder | null> {
  const [order] = await getDb().select().from(t.giftOrders).where(eq(t.giftOrders.boardId, boardId)).limit(1);
  return order ?? null;
}

/** Inputs for the payout check (US-12), gathered from the board, organiser and pot. */
async function payoutCheck(board: Board, totalFils: number): Promise<PayoutHoldReason[]> {
  const db = getDb();
  const [organiser] = await db.select().from(t.users).where(eq(t.users.id, board.organiserId));
  const [previous] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(t.boards)
    .where(and(eq(t.boards.organiserId, board.organiserId), eq(t.boards.giftPotEnabled, true), lt(t.boards.createdAt, board.createdAt)));
  const contributors = await db
    .select({ email: t.contributions.contributorEmail })
    .from(t.contributions)
    .where(and(eq(t.contributions.boardId, board.id), eq(t.contributions.status, "succeeded")));
  const [flagged] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(t.posts)
    .where(and(eq(t.posts.boardId, board.id), inArray(t.posts.moderationStatus, ["held", "blocked"])));

  return payoutHoldReasons({
    totalFils,
    limitFils: potLimitFils(previous?.n ?? 0),
    // Work boards only: compare contributors' email domains with the organiser's.
    companyDomain: board.companyId && organiser ? (organiser.email.split("@")[1] ?? null) : null,
    contributorEmails: contributors.map((c) => c.email),
    countriesSeen: board.openedCountries.length,
    hasFlaggedPost: (flagged?.n ?? 0) > 0,
    organiserCreatedAt: organiser?.createdAt ?? new Date(),
  });
}

export type ChooseGiftResult =
  | { ok: true; order: GiftOrder; held: boolean }
  | { ok: false; error: "notClosed" | "alreadyChosen" | "notInBudget" | "emptyPot" | "issueFailed" };

/**
 * The organiser picks a gift after the board closes. The payout check runs first;
 * if any rule is triggered the order is held for review (up to 1 working day).
 * Otherwise the pot is paid out and the gift card issued straight away.
 */
export async function chooseGift(boardId: string, userId: string, sku: string): Promise<ChooseGiftResult> {
  const { board } = await getBoardForOrganiser(boardId, userId);
  if (board.status !== "closed" || !board.giftPotEnabled) return { ok: false, error: "notClosed" };
  if (await getGiftOrder(board.id)) return { ok: false, error: "alreadyChosen" };
  const { pot, catalogue } = await giftOptionsFor(board);
  if (pot.totalFils <= 0) return { ok: false, error: "emptyPot" };
  const choice = catalogue.find((c) => c.sku === sku);
  if (!choice) return { ok: false, error: "notInBudget" };

  const reasons = await payoutCheck(board, pot.totalFils);
  const held = reasons.length > 0;
  const db = getDb();
  const [option] = await db
    .insert(t.giftOptions)
    .values({ boardId, provider: process.env.GIFT_PROVIDER || "mock", sku: choice.sku, title: choice.title, priceFils: choice.cardValueFils, reason: choice.reason, rank: 0 })
    .returning();
  const [order] = await db
    .insert(t.giftOrders)
    .values({ boardId, giftOptionId: option!.id, amountFils: choice.cardValueFils, payoutHold: held, payoutHoldReasons: reasons, status: "pending", delivery: {} })
    .returning();
  assertMove("closed", "gift_chosen");
  await db.update(t.boards).set({ status: "gift_chosen" }).where(and(eq(t.boards.id, boardId), eq(t.boards.status, "closed")));
  await audit({ actorId: userId, action: held ? "gift.held" : "gift.chosen", entity: "gift_order", entityId: order!.id, after: { sku: choice.sku, amountFils: choice.cardValueFils, reasons } });

  if (held) return { ok: true, order: order!, held: true };
  const issued = await issueOrder(board, order!, choice.sku);
  return issued ? { ok: true, order: issued, held: false } : { ok: false, error: "issueFailed" };
}

/** Pay the pot out to the gift order and issue the card (also used after a held order is approved). */
export async function issueOrder(board: Board, order: GiftOrder, sku: string): Promise<GiftOrder | null> {
  const payout = await getPaymentProvider().releasePayout(board.id, order.id);
  if (payout.status !== "released") return null;
  const gift = await getGiftProvider().issueGift({
    sku,
    amountFils: order.amountFils,
    recipientEmail: board.recipientEmail ?? "",
    message: board.title,
  });
  const db = getDb();
  if (gift.status === "failed") {
    await db.update(t.giftOrders).set({ status: "failed" }).where(eq(t.giftOrders.id, order.id));
    await audit({ action: "gift.issue_failed", entity: "gift_order", entityId: order.id });
    return null;
  }
  const [updated] = await db
    .update(t.giftOrders)
    .set({ status: gift.status === "issued" ? "issued" : "pending", providerRef: gift.providerRef, delivery: { redeemPath: gift.redeemUrl ?? null } })
    .where(eq(t.giftOrders.id, order.id))
    .returning();
  await audit({ action: "gift.issued", entity: "gift_order", entityId: order.id, after: { providerRef: gift.providerRef } });
  return updated ?? null;
}

// ---------------------------------------------------------------------------
// The recipient sees the gift after confirming their email (US-08)
// ---------------------------------------------------------------------------

type Delivery = {
  redeemPath?: string | null;
  codeHash?: string;
  codeExpiresAt?: string;
  attempts?: number;
  viewerHash?: string;
};
const CODE_TTL_MS = 10 * 60 * 1000;
const MAX_ATTEMPTS = 5;

const sha = (s: string) => createHash("sha256").update(s).digest("hex");

/** Email a 6-digit code to the recipient's address. Returns false if there's no email or no issued gift. */
export async function sendGiftCode(board: Board): Promise<boolean> {
  const order = await getGiftOrder(board.id);
  if (!order || order.status !== "issued" || !board.recipientEmail) return false;
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  const delivery: Delivery = { ...(order.delivery as Delivery), codeHash: sha(`${order.id}:${code}`), codeExpiresAt: new Date(Date.now() + CODE_TTL_MS).toISOString(), attempts: 0 };
  await getDb().update(t.giftOrders).set({ delivery }).where(eq(t.giftOrders.id, order.id));
  const { sendGiftCodeEmail } = await import("@/lib/email/send");
  await sendGiftCodeEmail(board, code);
  return true;
}

export type VerifyCodeResult = { ok: true; viewerKey: string } | { ok: false; error: "wrong" | "expired" | "tooMany" };

/** Check the code; on success returns a key for an httpOnly cookie that unlocks the gift details. */
export async function verifyGiftCode(board: Board, code: string): Promise<VerifyCodeResult> {
  const order = await getGiftOrder(board.id);
  const delivery = (order?.delivery ?? {}) as Delivery;
  if (!order || !delivery.codeHash || !delivery.codeExpiresAt) return { ok: false, error: "expired" };
  if (new Date(delivery.codeExpiresAt).getTime() < Date.now()) return { ok: false, error: "expired" };
  if ((delivery.attempts ?? 0) >= MAX_ATTEMPTS) return { ok: false, error: "tooMany" };
  const given = Buffer.from(sha(`${order.id}:${code.trim()}`));
  const expected = Buffer.from(delivery.codeHash);
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) {
    await getDb().update(t.giftOrders).set({ delivery: { ...delivery, attempts: (delivery.attempts ?? 0) + 1 } }).where(eq(t.giftOrders.id, order.id));
    return { ok: false, error: "wrong" };
  }
  const viewerKey = generateToken();
  await getDb()
    .update(t.giftOrders)
    .set({ delivery: { redeemPath: delivery.redeemPath ?? null, viewerHash: hashToken(viewerKey) } })
    .where(eq(t.giftOrders.id, order.id));
  await audit({ action: "gift.viewed", entity: "gift_order", entityId: order.id });
  return { ok: true, viewerKey };
}

/** Gift details for the recipient, only if this browser verified the code. */
export async function giftForViewer(board: Board, viewerKey: string | null) {
  const order = await getGiftOrder(board.id);
  if (!order) return { state: "none" as const };
  if (order.payoutHold || order.status === "pending") return { state: "onItsWay" as const };
  if (order.status === "failed") return { state: "onItsWay" as const };
  const delivery = order.delivery as Delivery;
  const unlocked = Boolean(viewerKey && delivery.viewerHash && hashToken(viewerKey) === delivery.viewerHash);
  if (!unlocked) return { state: "locked" as const, hasEmail: Boolean(board.recipientEmail) };
  const [option] = order.giftOptionId ? await getDb().select().from(t.giftOptions).where(eq(t.giftOptions.id, order.giftOptionId)) : [];
  return { state: "unlocked" as const, title: option?.title ?? "", amountFils: order.amountFils, redeemPath: delivery.redeemPath ?? null };
}

/** The mock redeem page looks the card up by its provider reference. */
export async function giftByProviderRef(providerRef: string) {
  if (!/^mockgift_[0-9A-Za-z]+$/.test(providerRef)) return null;
  const [row] = await getDb()
    .select({ amountFils: t.giftOrders.amountFils, title: t.giftOptions.title })
    .from(t.giftOrders)
    .leftJoin(t.giftOptions, eq(t.giftOptions.id, t.giftOrders.giftOptionId))
    .where(eq(t.giftOrders.providerRef, providerRef));
  return row ?? null;
}
