import { rules } from "@/lib/config/rules";

/**
 * Board statuses and allowed moves — docs/brief.md → "Board statuses and allowed moves".
 *
 *   draft → collecting            (organiser publishes the link)
 *   collecting → closed           (at deadline_at, or closed early)
 *   closed → gift_chosen          (gift picked; skipped without a gift pot)
 *   closed | gift_chosen → revealed (at reveal_at)
 *   revealed → archived           (12 months after the reveal, or deleted)
 *   any status before revealed → cancelled (all contributions refunded)
 */
export const boardStatuses = [
  "draft",
  "collecting",
  "closed",
  "gift_chosen",
  "revealed",
  "archived",
  "cancelled",
] as const;
export type BoardStatus = (typeof boardStatuses)[number];

const moves: Record<BoardStatus, readonly BoardStatus[]> = {
  draft: ["collecting", "cancelled"],
  collecting: ["closed", "cancelled"],
  closed: ["gift_chosen", "revealed", "cancelled"],
  gift_chosen: ["revealed", "cancelled"],
  revealed: ["archived"],
  archived: [],
  cancelled: [],
};

export function canMove(from: BoardStatus, to: BoardStatus): boolean {
  return moves[from].includes(to);
}

export class InvalidStatusMoveError extends Error {
  constructor(from: BoardStatus, to: BoardStatus) {
    super(`A board can't move from "${from}" to "${to}".`);
    this.name = "InvalidStatusMoveError";
  }
}

export function assertMove(from: BoardStatus, to: BoardStatus) {
  if (!canMove(from, to)) throw new InvalidStatusMoveError(from, to);
}

export type TimedBoard = {
  status: BoardStatus;
  deadlineAt: Date | null;
  revealAt: Date | null;
};

function addMonths(date: Date, months: number) {
  const d = new Date(date);
  d.setUTCMonth(d.getUTCMonth() + months);
  return d;
}

/**
 * The time-driven moves that are due for this board at `now`, in order.
 * Background jobs apply them on schedule; pages also apply them when a board
 * is opened, so nothing depends on a job running at exactly the right second.
 */
export function dueTransitions(board: TimedBoard, now: Date = new Date()): BoardStatus[] {
  const steps: BoardStatus[] = [];
  let status = board.status;
  const t = now.getTime();

  if (status === "collecting" && board.deadlineAt && board.deadlineAt.getTime() <= t) {
    steps.push((status = "closed"));
  }
  if ((status === "closed" || status === "gift_chosen") && board.revealAt && board.revealAt.getTime() <= t) {
    steps.push((status = "revealed"));
  }
  if (
    status === "revealed" &&
    board.revealAt &&
    addMonths(board.revealAt, rules.board.archiveAfterRevealMonths).getTime() <= t
  ) {
    steps.push((status = "archived"));
  }
  return steps;
}

/** The status the board should have at `now`, after any due time-driven moves. */
export function effectiveStatus(board: TimedBoard, now: Date = new Date()): BoardStatus {
  return dueTransitions(board, now).at(-1) ?? board.status;
}

/**
 * Whether contributors may add or edit messages. Late messages are allowed after
 * the deadline until the reveal (brief → Business rules); late money is not.
 */
export function canPost(board: TimedBoard, now: Date = new Date()): boolean {
  const status = effectiveStatus(board, now);
  if (status === "collecting") return true;
  if ((status === "closed" || status === "gift_chosen") && rules.board.lateMessagesAllowed) {
    return !board.revealAt || board.revealAt.getTime() > now.getTime();
  }
  return false;
}

/** Whether the board's public link shows the board (published and not cancelled or archived). */
export function isPublicStatus(status: BoardStatus): boolean {
  return status === "collecting" || status === "closed" || status === "gift_chosen" || status === "revealed";
}

/** Organisers can edit settings until the board is revealed. */
export function isEditable(status: BoardStatus): boolean {
  return status === "draft" || status === "collecting" || status === "closed" || status === "gift_chosen";
}

/** Grouping for "My boards": active (draft/collecting), upcoming (closed, waiting for reveal), past. */
export function boardGroup(status: BoardStatus): "active" | "upcoming" | "past" {
  if (status === "draft" || status === "collecting") return "active";
  if (status === "closed" || status === "gift_chosen") return "upcoming";
  return "past";
}
