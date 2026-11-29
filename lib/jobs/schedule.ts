import "server-only";
import type { Board } from "@/lib/boards/service";
import { inngest, inngestEnabled } from "./inngest";

/**
 * Tell Inngest about a board's deadline and reveal time. Called on publish and
 * whenever the schedule changes. If Inngest isn't set up, statuses still move on
 * time because pages apply due moves when a board is opened (docs/decisions.md).
 */
export async function scheduleBoardJobs(board: Pick<Board, "id" | "deadlineAt" | "revealAt" | "status">): Promise<void> {
  if (!inngestEnabled() || board.status === "draft" || board.status === "cancelled") return;
  try {
    await inngest.send({
      name: "board/schedule.changed",
      data: {
        boardId: board.id,
        deadlineAt: board.deadlineAt?.toISOString() ?? null,
        revealAt: board.revealAt?.toISOString() ?? null,
      },
    });
  } catch (e) {
    console.error("Could not schedule board jobs", e instanceof Error ? e.message : e);
  }
}
