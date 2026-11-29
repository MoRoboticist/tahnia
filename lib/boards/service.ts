import "server-only";
import { and, asc, count, desc, eq, inArray, or, sql } from "drizzle-orm";
import { getDb, schema as t } from "@/lib/db/client";
import { generateBoardSlug, generateToken } from "@/lib/security/tokens";
import type { BoardFormValues } from "./form";
import { giftPotAllowed } from "./form";
import { assertMove, dueTransitions, type BoardStatus } from "./status";
import { validateSchedule } from "./schedule";

/**
 * Board actions for organisers. The database connection bypasses row-level
 * security, so EVERY function here checks the caller's permission first
 * (CLAUDE.md → permissions on the server and with RLS) and writes an audit entry.
 */

export type Board = typeof t.boards.$inferSelect;
export type OrganiserRole = "owner" | "co";

export class BoardAccessError extends Error {
  constructor(message = "You don't have access to this board.") {
    super(message);
    this.name = "BoardAccessError";
  }
}

type AuditInput = {
  actorId?: string | null;
  actorToken?: string | null;
  action: string;
  entity: string;
  entityId?: string | null;
  before?: unknown;
  after?: unknown;
  reason?: string | null;
};

export async function audit(entry: AuditInput, db = getDb()) {
  await db.insert(t.auditLog).values({
    actorId: entry.actorId ?? null,
    actorToken: entry.actorToken ?? null,
    action: entry.action,
    entity: entry.entity,
    entityId: entry.entityId ?? null,
    before: entry.before ?? null,
    after: entry.after ?? null,
    reason: entry.reason ?? null,
  });
}

/** The user's role on a board, or null if they aren't an organiser. */
export async function organiserRole(boardId: string, userId: string): Promise<OrganiserRole | null> {
  const db = getDb();
  const [board] = await db
    .select({ organiserId: t.boards.organiserId })
    .from(t.boards)
    .where(eq(t.boards.id, boardId));
  if (!board) return null;
  if (board.organiserId === userId) return "owner";
  const [row] = await db
    .select({ role: t.boardOrganisers.role })
    .from(t.boardOrganisers)
    .where(and(eq(t.boardOrganisers.boardId, boardId), eq(t.boardOrganisers.userId, userId)));
  return row?.role ?? null;
}

/**
 * Apply time-driven moves that are due (deadline → closed, reveal → revealed,
 * 12 months → archived). Safe to call often: each move only happens once, guarded
 * by the current status in the UPDATE.
 */
export async function syncBoardStatus(board: Board, now = new Date()): Promise<Board> {
  const steps = dueTransitions(board, now);
  if (steps.length === 0) return board;
  const db = getDb();
  let current = board;
  for (const next of steps) {
    const [updated] = await db
      .update(t.boards)
      .set({ status: next })
      .where(and(eq(t.boards.id, current.id), eq(t.boards.status, current.status)))
      .returning();
    if (!updated) {
      // Someone else moved it first: reload and stop.
      const [fresh] = await db.select().from(t.boards).where(eq(t.boards.id, board.id));
      return fresh ?? current;
    }
    await audit({
      action: `board.${next}`,
      entity: "board",
      entityId: current.id,
      before: { status: current.status },
      after: { status: next },
      reason: "schedule",
    });
    current = updated;
    if (next === "revealed") {
      // Imported lazily: email → boards would otherwise be a circular import.
      const { sendRevealEmail } = await import("@/lib/email/send");
      await sendRevealEmail(current);
    }
  }
  return current;
}

export type BoardListItem = Board & { role: OrganiserRole; postCount: number };

/** Boards the user organises or co-organises, newest first, with statuses brought up to date. */
export async function listBoardsForUser(userId: string): Promise<BoardListItem[]> {
  const db = getDb();
  const coBoards = db
    .select({ id: t.boardOrganisers.boardId })
    .from(t.boardOrganisers)
    .where(eq(t.boardOrganisers.userId, userId));
  const rows = await db
    .select()
    .from(t.boards)
    .where(or(eq(t.boards.organiserId, userId), inArray(t.boards.id, coBoards)))
    .orderBy(desc(t.boards.createdAt));
  if (rows.length === 0) return [];

  const counts = await db
    .select({ boardId: t.posts.boardId, n: count() })
    .from(t.posts)
    .where(
      and(
        inArray(t.posts.boardId, rows.map((r) => r.id)),
        inArray(t.posts.moderationStatus, ["approved", "pending"]),
      ),
    )
    .groupBy(t.posts.boardId);
  const countBy = new Map(counts.map((c) => [c.boardId, Number(c.n)]));

  const synced = await Promise.all(rows.map((b) => syncBoardStatus(b)));
  return synced.map((b) => ({
    ...b,
    role: b.organiserId === userId ? "owner" : "co",
    postCount: countBy.get(b.id) ?? 0,
  }));
}

/** A board the user organises (statuses synced), or throws BoardAccessError. */
export async function getBoardForOrganiser(boardId: string, userId: string) {
  if (!/^[0-9a-f-]{36}$/i.test(boardId)) throw new BoardAccessError();
  const role = await organiserRole(boardId, userId);
  if (!role) throw new BoardAccessError();
  const [board] = await getDb().select().from(t.boards).where(eq(t.boards.id, boardId));
  if (!board) throw new BoardAccessError();
  return { board: await syncBoardStatus(board), role };
}

export async function createBoard(userId: string, values: BoardFormValues): Promise<Board> {
  const db = getDb();
  const [board] = await db
    .insert(t.boards)
    .values({
      slug: generateBoardSlug(),
      organiserId: userId,
      occasion: values.occasion,
      recipientName: values.recipientName,
      recipientEmail: values.recipientEmail,
      title: values.title,
      designId: values.designId,
      locale: values.locale,
      deadlineAt: values.deadlineAt,
      revealAt: values.revealAt,
      surpriseMode: values.surpriseMode,
      giftPotEnabled: values.giftPotEnabled && giftPotAllowed(values.occasion),
      suggestedAmountFils: values.suggestedAmountFils,
      targetAmountFils: values.targetAmountFils,
      status: "draft",
    })
    .returning();
  await audit({ actorId: userId, action: "board.created", entity: "board", entityId: board!.id, after: { title: board!.title, occasion: board!.occasion } });
  return board!;
}

/** Whether anyone has paid into this board's pot (succeeded or refunded payments). */
export async function hasPayments(boardId: string): Promise<boolean> {
  const [row] = await getDb()
    .select({ id: t.contributions.id })
    .from(t.contributions)
    .where(and(eq(t.contributions.boardId, boardId), inArray(t.contributions.status, ["succeeded", "refunded"])))
    .limit(1);
  return Boolean(row);
}

export async function updateBoard(boardId: string, userId: string, values: BoardFormValues) {
  const { board } = await getBoardForOrganiser(boardId, userId);
  if (!(["draft", "collecting", "closed", "gift_chosen"] as BoardStatus[]).includes(board.status)) {
    throw new BoardAccessError("This board can no longer be edited.");
  }
  const [updated] = await getDb()
    .update(t.boards)
    .set({
      occasion: values.occasion,
      recipientName: values.recipientName,
      recipientEmail: values.recipientEmail,
      title: values.title,
      designId: values.designId,
      locale: values.locale,
      deadlineAt: values.deadlineAt,
      revealAt: values.revealAt,
      surpriseMode: values.surpriseMode,
      // Once anyone has paid, the pot stays on (refunds happen only by cancelling the board).
      giftPotEnabled: (values.giftPotEnabled || (await hasPayments(boardId))) && giftPotAllowed(values.occasion),
      suggestedAmountFils: values.suggestedAmountFils ?? board.suggestedAmountFils,
      targetAmountFils: values.giftPotEnabled ? values.targetAmountFils : board.targetAmountFils,
    })
    .where(eq(t.boards.id, boardId))
    .returning();
  await audit({
    actorId: userId,
    action: "board.updated",
    entity: "board",
    entityId: boardId,
    before: { title: board.title, deadlineAt: board.deadlineAt, revealAt: board.revealAt },
    after: { title: updated!.title, deadlineAt: updated!.deadlineAt, revealAt: updated!.revealAt },
  });
  return updated!;
}

export type PublishError = "notDraft" | ReturnType<typeof validateSchedule>[number];

/** draft → collecting: the link goes live. Creates the recipient's reveal token. */
export async function publishBoard(boardId: string, userId: string, now = new Date()) {
  const { board } = await getBoardForOrganiser(boardId, userId);
  if (board.status !== "draft") return { ok: false as const, error: "notDraft" as PublishError };
  const scheduleErrors = validateSchedule({ deadlineAt: board.deadlineAt, revealAt: board.revealAt }, now);
  if (scheduleErrors.length > 0) return { ok: false as const, error: scheduleErrors[0] as PublishError };
  assertMove("draft", "collecting");
  const [updated] = await getDb()
    .update(t.boards)
    .set({ status: "collecting", publishedAt: now, recipientToken: board.recipientToken ?? generateToken() })
    .where(and(eq(t.boards.id, boardId), eq(t.boards.status, "draft")))
    .returning();
  if (!updated) return { ok: false as const, error: "notDraft" as PublishError };
  await audit({ actorId: userId, action: "board.published", entity: "board", entityId: boardId, before: { status: "draft" }, after: { status: "collecting" } });
  return { ok: true as const, board: updated };
}

/** collecting → closed early by an organiser. */
export async function closeBoard(boardId: string, userId: string) {
  const { board } = await getBoardForOrganiser(boardId, userId);
  if (board.status !== "collecting") return board;
  assertMove("collecting", "closed");
  const [updated] = await getDb()
    .update(t.boards)
    .set({ status: "closed", deadlineAt: new Date() })
    .where(and(eq(t.boards.id, boardId), eq(t.boards.status, "collecting")))
    .returning();
  await audit({ actorId: userId, action: "board.closed", entity: "board", entityId: boardId, before: { status: "collecting" }, after: { status: "closed" }, reason: "closed early by organiser" });
  return updated ?? board;
}

/** Any status before revealed → cancelled. (Refunds arrive with the gift pot in M3.) */
export async function cancelBoard(boardId: string, userId: string) {
  const { board } = await getBoardForOrganiser(boardId, userId);
  assertMove(board.status, "cancelled");
  const [updated] = await getDb()
    .update(t.boards)
    .set({ status: "cancelled" })
    .where(and(eq(t.boards.id, boardId), eq(t.boards.status, board.status)))
    .returning();
  await audit({ actorId: userId, action: "board.cancelled", entity: "board", entityId: boardId, before: { status: board.status }, after: { status: "cancelled" } });
  return updated ?? board;
}

/** Owner only. Deletes the board, its posts and (via the caller) their media. */
export async function deleteBoard(boardId: string, userId: string) {
  const { board, role } = await getBoardForOrganiser(boardId, userId);
  if (role !== "owner") throw new BoardAccessError("Only the board's owner can delete it.");
  const db = getDb();
  const media = await db.select({ media: t.posts.media }).from(t.posts).where(eq(t.posts.boardId, boardId));
  await audit({ actorId: userId, action: "board.deleted", entity: "board", entityId: boardId, before: { title: board.title, status: board.status } });
  await db.delete(t.boards).where(eq(t.boards.id, boardId));
  return media.flatMap((m) => m.media.map((item) => item.path));
}

// ---------------------------------------------------------------------------
// Co-organisers
// ---------------------------------------------------------------------------

export async function listOrganisers(boardId: string, userId: string) {
  await getBoardForOrganiser(boardId, userId);
  return getDb()
    .select({ userId: t.users.id, email: t.users.email, name: t.users.name, role: t.boardOrganisers.role })
    .from(t.boardOrganisers)
    .innerJoin(t.users, eq(t.users.id, t.boardOrganisers.userId))
    .where(eq(t.boardOrganisers.boardId, boardId))
    .orderBy(asc(t.boardOrganisers.createdAt));
}

export type AddCoOrganiserResult = "added" | "alreadyOrganiser" | "noAccount" | "notOwner";

/** Owner adds a co-organiser by email. The person needs a Tahnia account (see docs/decisions.md). */
export async function addCoOrganiser(boardId: string, userId: string, email: string): Promise<AddCoOrganiserResult> {
  const { role } = await getBoardForOrganiser(boardId, userId);
  if (role !== "owner") return "notOwner";
  const db = getDb();
  const [person] = await db
    .select({ id: t.users.id })
    .from(t.users)
    .where(sql`lower(${t.users.email}) = ${email.trim().toLowerCase()}`);
  if (!person) return "noAccount";
  const inserted = await db
    .insert(t.boardOrganisers)
    .values({ boardId, userId: person.id, role: "co" })
    .onConflictDoNothing()
    .returning();
  if (inserted.length === 0) return "alreadyOrganiser";
  await audit({ actorId: userId, action: "board.co_organiser_added", entity: "board", entityId: boardId, after: { userId: person.id } });
  return "added";
}

export async function removeCoOrganiser(boardId: string, userId: string, coUserId: string) {
  const { role } = await getBoardForOrganiser(boardId, userId);
  if (role !== "owner") throw new BoardAccessError("Only the board's owner can remove co-organisers.");
  await getDb()
    .delete(t.boardOrganisers)
    .where(and(eq(t.boardOrganisers.boardId, boardId), eq(t.boardOrganisers.userId, coUserId), eq(t.boardOrganisers.role, "co")));
  await audit({ actorId: userId, action: "board.co_organiser_removed", entity: "board", entityId: boardId, before: { userId: coUserId } });
}

// ---------------------------------------------------------------------------
// Posts, as organisers see them
// ---------------------------------------------------------------------------

/** Who has posted (names and times), for the manage screen. */
export async function listPostsForOrganiser(boardId: string, userId: string) {
  await getBoardForOrganiser(boardId, userId);
  return getDb()
    .select({
      id: t.posts.id,
      authorName: t.posts.authorName,
      createdAt: t.posts.createdAt,
      moderationStatus: t.posts.moderationStatus,
      hasMedia: sql<boolean>`jsonb_array_length(${t.posts.media}) > 0`,
    })
    .from(t.posts)
    .where(eq(t.posts.boardId, boardId))
    .orderBy(desc(t.posts.createdAt));
}
