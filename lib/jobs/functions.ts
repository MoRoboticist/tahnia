import { eq } from "drizzle-orm";
import { getDb, schema as t } from "@/lib/db/client";
import { syncBoardStatus } from "@/lib/boards/service";
import { inngest } from "./inngest";

async function syncBoard(boardId: string) {
  const [board] = await getDb().select().from(t.boards).where(eq(t.boards.id, boardId));
  if (!board) return { status: "deleted" };
  const synced = await syncBoardStatus(board);
  return { status: synced.status };
}

/**
 * Closes a board at its deadline and reveals it at its reveal time (which also
 * emails the recipient). Re-sent whenever the schedule changes; the newest run
 * replaces the old one for the same board.
 */
export const boardLifecycle = inngest.createFunction(
  {
    id: "board-lifecycle",
    triggers: [{ event: "board/schedule.changed" }],
    singleton: { key: "event.data.boardId", mode: "cancel" },
  },
  async ({ event, step }) => {
    const { boardId, deadlineAt, revealAt } = event.data as { boardId: string; deadlineAt: string | null; revealAt: string | null };
    if (deadlineAt) {
      await step.sleepUntil("wait-for-deadline", new Date(deadlineAt));
      await step.run("close-at-deadline", () => syncBoard(boardId));
    }
    if (revealAt) {
      await step.sleepUntil("wait-for-reveal", new Date(revealAt));
      return step.run("reveal", () => syncBoard(boardId));
    }
    return { status: "no-reveal-time" };
  },
);

export const functions = [boardLifecycle];
