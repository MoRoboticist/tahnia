import { rules } from "@/lib/config/rules";

/**
 * Deadline and reveal checks (brief → Business rules):
 * - Deadline: 1 hour to 60 days after publishing.
 * - Reveal: at or after the deadline, up to 90 days later.
 */
export type ScheduleError =
  | "deadlineRequired"
  | "revealRequired"
  | "deadlineTooSoon"
  | "deadlineTooLate"
  | "revealBeforeDeadline"
  | "revealTooLate";

export function validateSchedule(
  input: { deadlineAt: Date | null; revealAt: Date | null },
  publishedAt: Date = new Date(),
): ScheduleError[] {
  const errors: ScheduleError[] = [];
  const { deadlineAt, revealAt } = input;
  if (!deadlineAt) errors.push("deadlineRequired");
  if (!revealAt) errors.push("revealRequired");
  if (!deadlineAt || !revealAt) return errors;

  const sincePublish = deadlineAt.getTime() - publishedAt.getTime();
  if (sincePublish < rules.board.deadlineMinAfterPublishMs) errors.push("deadlineTooSoon");
  if (sincePublish > rules.board.deadlineMaxAfterPublishMs) errors.push("deadlineTooLate");

  const afterDeadline = revealAt.getTime() - deadlineAt.getTime();
  if (afterDeadline < 0) errors.push("revealBeforeDeadline");
  if (afterDeadline > rules.board.revealMaxAfterDeadlineMs) errors.push("revealTooLate");
  return errors;
}

/** UAE local time has a fixed +04:00 offset (no daylight saving). */
const UAE_OFFSET = "+04:00";

/** "2026-12-03T12:00" (as typed in a datetime-local input, meaning UAE time) → Date. */
export function uaeLocalToDate(value: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return null;
  const d = new Date(`${value}:00${UAE_OFFSET}`);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** Date → "2026-12-03T12:00" in UAE time, for datetime-local inputs. */
export function dateToUaeLocal(date: Date): string {
  const shifted = new Date(date.getTime() + 4 * 60 * 60 * 1000);
  return shifted.toISOString().slice(0, 16);
}

/** A sensible default schedule: deadline in 3 days at 12:00 UAE, reveal the next day at 09:00. */
export function defaultSchedule(now: Date = new Date()) {
  const day = 24 * 60 * 60 * 1000;
  const deadlineDay = dateToUaeLocal(new Date(now.getTime() + 3 * day)).slice(0, 10);
  const revealDay = dateToUaeLocal(new Date(now.getTime() + 4 * day)).slice(0, 10);
  return { deadline: `${deadlineDay}T12:00`, reveal: `${revealDay}T09:00` };
}
