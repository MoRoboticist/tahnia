import "server-only";
import type { Board } from "@/lib/boards/service";

/**
 * Tell the background-job service about a board's deadline and reveal time.
 * Filled in with Inngest in the reveal step of M1. Until then, statuses still move
 * on time because every page applies due moves when a board is opened.
 */
export async function scheduleBoardJobs(board: Pick<Board, "id" | "deadlineAt" | "revealAt" | "status">): Promise<void> {
  void board;
}
