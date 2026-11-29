import "server-only";
import { and, eq, gt, inArray, or, sql } from "drizzle-orm";
import { getDb, schema as t } from "@/lib/db/client";
import { contributorFeeFils, type PaymentMethod } from "@/lib/money";
import { getPaymentProvider } from "@/lib/providers";
import type { PaymentEvent } from "@/lib/providers/payment";
import { audit, getBoardForOrganiser, type Board } from "@/lib/boards/service";
import { potProgressPercent, refundsAllowed, validateContribution, type ContributionError } from "./rules";

/**
 * Gift pot: chipping in (US-05), what organisers see, payment webhooks and refunds.
 * Contributors never see each other's amounts; organisers see "paid" and an amount
 * only when the contributor allowed it. No card data is ever handled here.
 */

const PENDING_TTL_MS = 60 * 60 * 1000; // unfinished checkouts stop counting after an hour

export type PotSummary = {
  totalFils: number;
  contributors: number;
  targetFils: number | null;
  suggestedFils: number | null;
  percent: number | null;
};

/** Total collected (amounts, not fees) and number of people who chipped in. Never per-person amounts. */
export async function getPotSummary(board: Pick<Board, "id" | "targetAmountFils" | "suggestedAmountFils">): Promise<PotSummary> {
  const [row] = await getDb()
    .select({
      total: sql<number>`coalesce(sum(${t.contributions.amountFils}), 0)::int`,
      people: sql<number>`count(distinct lower(${t.contributions.contributorEmail}))::int`,
    })
    .from(t.contributions)
    .where(and(eq(t.contributions.boardId, board.id), eq(t.contributions.status, "succeeded")));
  const totalFils = row?.total ?? 0;
  return {
    totalFils,
    contributors: row?.people ?? 0,
    targetFils: board.targetAmountFils,
    suggestedFils: board.suggestedAmountFils,
    percent: potProgressPercent(totalFils, board.targetAmountFils),
  };
}

export type StartContributionInput = {
  name: string;
  email: string;
  amountFils: number;
  method: PaymentMethod;
  showAmountToOrganiser: boolean;
  locale: "en" | "ar";
};

export type StartContributionResult =
  | { ok: true; checkoutUrl: string; contributionId: string }
  | { ok: false; error: ContributionError | "nameRequired" | "emailRequired" };

/** US-05: create a pending contribution and send the contributor to the provider's hosted checkout. */
export async function startContribution(board: Board, input: StartContributionInput): Promise<StartContributionResult> {
  if (!input.name.trim()) return { ok: false, error: "nameRequired" };
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(input.email)) return { ok: false, error: "emailRequired" };
  const db = getDb();
  const email = input.email.trim().toLowerCase();

  const [others] = await db
    .select({ n: sql<number>`count(distinct lower(${t.contributions.contributorEmail}))::int` })
    .from(t.contributions)
    .where(
      and(
        eq(t.contributions.boardId, board.id),
        sql`lower(${t.contributions.contributorEmail}) <> ${email}`,
        or(
          eq(t.contributions.status, "succeeded"),
          and(eq(t.contributions.status, "pending"), gt(t.contributions.createdAt, new Date(Date.now() - PENDING_TTL_MS))),
        ),
      ),
    );
  const error = validateContribution({ board, amountFils: input.amountFils, existingContributors: others?.n ?? 0 });
  if (error) return { ok: false, error };

  const feeFils = contributorFeeFils(input.amountFils, input.method);
  const provider = getPaymentProvider();
  const [contribution] = await db
    .insert(t.contributions)
    .values({
      boardId: board.id,
      contributorName: input.name.trim().slice(0, 80),
      contributorEmail: email,
      amountFils: input.amountFils,
      feeFils,
      provider: process.env.PAYMENT_PROVIDER || "mock",
      method: input.method,
      locale: input.locale,
      showAmountToOrganiser: input.showAmountToOrganiser,
      status: "pending",
    })
    .returning();

  const base = `/${input.locale}/b/${board.slug}/pay`;
  const checkout = await provider.createCheckout({
    boardId: board.id,
    contributionId: contribution!.id,
    amountFils: input.amountFils,
    feeFils,
    currency: "AED",
    contributorEmail: email,
    locale: input.locale,
    successUrl: `${base}/done?c=${contribution!.id}`,
    cancelUrl: `${base}?cancelled=${contribution!.id}`,
  });
  await db.update(t.contributions).set({ providerRef: checkout.providerRef }).where(eq(t.contributions.id, contribution!.id));
  await audit({
    actorToken: null,
    action: "contribution.started",
    entity: "contribution",
    entityId: contribution!.id,
    after: { boardId: board.id, amountFils: input.amountFils, feeFils, method: input.method },
  });
  return { ok: true, checkoutUrl: checkout.checkoutUrl, contributionId: contribution!.id };
}

/** For the "done" page after checkout: this contribution's status on this board. */
export async function getContributionStatus(board: Board, contributionId: string) {
  if (!/^[0-9a-f-]{36}$/i.test(contributionId)) return null;
  const [row] = await getDb()
    .select({ status: t.contributions.status, amountFils: t.contributions.amountFils, feeFils: t.contributions.feeFils })
    .from(t.contributions)
    .where(and(eq(t.contributions.id, contributionId), eq(t.contributions.boardId, board.id)));
  return row ?? { status: "failed" as const, amountFils: 0, feeFils: 0 };
}

/** The contributor pressed Cancel at checkout: remove the unfinished contribution (no partial record). */
export async function discardPendingContribution(board: Board, contributionId: string) {
  if (!/^[0-9a-f-]{36}$/i.test(contributionId)) return;
  await getDb()
    .delete(t.contributions)
    .where(and(eq(t.contributions.id, contributionId), eq(t.contributions.boardId, board.id), eq(t.contributions.status, "pending")));
}

/** The mock checkout page looks the payment up by its provider reference. */
export async function getContributionByProviderRef(providerRef: string) {
  if (!/^mockpay_[0-9A-Za-z]+$/.test(providerRef)) return null;
  const [row] = await getDb()
    .select({
      id: t.contributions.id,
      status: t.contributions.status,
      amountFils: t.contributions.amountFils,
      feeFils: t.contributions.feeFils,
      method: t.contributions.method,
      boardTitle: t.boards.title,
    })
    .from(t.contributions)
    .innerJoin(t.boards, eq(t.boards.id, t.contributions.boardId))
    .where(eq(t.contributions.providerRef, providerRef));
  return row ?? null;
}

export type ProcessResult = "processed" | "duplicate" | "unknownContribution";

/**
 * Handle a verified payment webhook once only: the raw event is saved first, and
 * the unique (provider, event_id) index stops a repeat from being processed again.
 */
export async function processPaymentEvent(provider: string, event: PaymentEvent): Promise<ProcessResult> {
  const db = getDb();
  const saved = await db
    .insert(t.webhookEvents)
    .values({ provider, eventId: event.eventId, type: event.type, payload: event.raw as object })
    .onConflictDoNothing()
    .returning({ id: t.webhookEvents.id });
  if (saved.length === 0) return "duplicate";

  const [contribution] = await db
    .select()
    .from(t.contributions)
    .where(and(eq(t.contributions.providerRef, event.providerRef), eq(t.contributions.id, event.contributionId)));
  if (!contribution) {
    await db.update(t.webhookEvents).set({ processedAt: new Date() }).where(eq(t.webhookEvents.id, saved[0]!.id));
    return "unknownContribution";
  }

  if (event.type === "payment.succeeded" && contribution.status === "pending") {
    // Trust our own record of the amount; a mismatch is logged, not accepted.
    if (event.amountFils !== contribution.amountFils || event.feeFils !== contribution.feeFils) {
      await audit({ action: "contribution.amount_mismatch", entity: "contribution", entityId: contribution.id, after: { event: event.amountFils, ours: contribution.amountFils } });
    } else {
      await db.update(t.contributions).set({ status: "succeeded" }).where(and(eq(t.contributions.id, contribution.id), eq(t.contributions.status, "pending")));
      await audit({ action: "contribution.succeeded", entity: "contribution", entityId: contribution.id, after: { amountFils: contribution.amountFils } });
      const { sendReceiptEmail } = await import("@/lib/email/send");
      await sendReceiptEmail(contribution.id);
    }
  } else if (event.type === "payment.failed" && contribution.status === "pending") {
    // A failed payment leaves no partial record (brief → US-05).
    await db.delete(t.contributions).where(and(eq(t.contributions.id, contribution.id), eq(t.contributions.status, "pending")));
    await audit({ action: "contribution.failed", entity: "contribution", entityId: contribution.id, before: { amountFils: contribution.amountFils } });
  } else if (event.type === "payment.refunded" && contribution.status === "succeeded") {
    await db.update(t.contributions).set({ status: "refunded" }).where(eq(t.contributions.id, contribution.id));
    await audit({ action: "contribution.refunded", entity: "contribution", entityId: contribution.id });
  }

  await db.update(t.webhookEvents).set({ processedAt: new Date() }).where(eq(t.webhookEvents.id, saved[0]!.id));
  return "processed";
}

export type OrganiserContribution = { id: string; name: string; paid: boolean; amountFils: number | null; createdAt: Date };

/** Who has paid (yes/no). Amounts only for contributors who allowed it (brief → Roles). */
export async function listContributionsForOrganiser(boardId: string, userId: string): Promise<OrganiserContribution[]> {
  await getBoardForOrganiser(boardId, userId);
  const rows = await getDb()
    .select()
    .from(t.contributions)
    .where(and(eq(t.contributions.boardId, boardId), inArray(t.contributions.status, ["succeeded", "refunded"])))
    .orderBy(t.contributions.createdAt);
  return rows.map((c) => ({
    id: c.id,
    name: c.contributorName,
    paid: c.status === "succeeded",
    amountFils: c.showAmountToOrganiser ? c.amountFils : null,
    createdAt: c.createdAt,
  }));
}

/** Whether a gift has been ordered for this board (after which refunds aren't possible). */
export async function giftOrdered(boardId: string): Promise<boolean> {
  const [row] = await getDb().select({ id: t.giftOrders.id }).from(t.giftOrders).where(eq(t.giftOrders.boardId, boardId)).limit(1);
  return Boolean(row);
}

/** Cancelling a board refunds everyone in full, amount and fee (brief → Refunds). */
export async function refundAll(boardId: string, actorId: string | null): Promise<{ refunded: number; failed: number }> {
  if (!refundsAllowed(await giftOrdered(boardId))) return { refunded: 0, failed: 0 };
  const db = getDb();
  const paid = await db
    .select()
    .from(t.contributions)
    .where(and(eq(t.contributions.boardId, boardId), eq(t.contributions.status, "succeeded")));
  const provider = getPaymentProvider();
  let refunded = 0;
  let failed = 0;
  const { sendRefundEmail } = await import("@/lib/email/send");
  for (const c of paid) {
    const result = c.providerRef ? await provider.refund(c.providerRef, c.amountFils + c.feeFils) : { status: "failed" as const };
    if (result.status === "refunded") {
      await db.update(t.contributions).set({ status: "refunded" }).where(eq(t.contributions.id, c.id));
      await audit({ actorId, action: "contribution.refunded", entity: "contribution", entityId: c.id, after: { refundedFils: c.amountFils + c.feeFils }, reason: "board cancelled" });
      await sendRefundEmail(c.id);
      refunded++;
    } else {
      await audit({ actorId, action: "contribution.refund_failed", entity: "contribution", entityId: c.id, reason: "board cancelled" });
      failed++;
    }
  }
  return { refunded, failed };
}

/** Remember which countries the board link was opened from (payout check). Capped at 10 entries. */
export async function recordCountry(board: Board, country: string | null) {
  if (!country || !/^[A-Z]{2}$/.test(country) || board.openedCountries.includes(country) || board.openedCountries.length >= 10) return;
  await getDb()
    .update(t.boards)
    .set({ openedCountries: sql`(select jsonb_agg(distinct c) from jsonb_array_elements_text(${t.boards.openedCountries} || ${JSON.stringify([country])}::jsonb) c)` })
    .where(eq(t.boards.id, board.id));
}
