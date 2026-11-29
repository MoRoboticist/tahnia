import { describe, expect, it } from "vitest";
import {
  boardGroup,
  canMove,
  canPost,
  dueTransitions,
  effectiveStatus,
  assertMove,
  type BoardStatus,
} from "@/lib/boards/status";

const hour = 3_600_000;
const now = new Date("2026-12-01T08:00:00Z");
const at = (h: number) => new Date(now.getTime() + h * hour);

describe("board status moves (brief → Board statuses and allowed moves)", () => {
  it.each<[BoardStatus, BoardStatus]>([
    ["draft", "collecting"],
    ["collecting", "closed"],
    ["closed", "gift_chosen"],
    ["closed", "revealed"],
    ["gift_chosen", "revealed"],
    ["revealed", "archived"],
    ["draft", "cancelled"],
    ["collecting", "cancelled"],
    ["closed", "cancelled"],
    ["gift_chosen", "cancelled"],
  ])("allows %s → %s", (from, to) => {
    expect(canMove(from, to)).toBe(true);
  });

  it.each<[BoardStatus, BoardStatus]>([
    ["draft", "revealed"],
    ["collecting", "revealed"],
    ["revealed", "cancelled"],
    ["archived", "collecting"],
    ["cancelled", "collecting"],
    ["revealed", "collecting"],
  ])("refuses %s → %s", (from, to) => {
    expect(canMove(from, to)).toBe(false);
    expect(() => assertMove(from, to)).toThrow();
  });
});

describe("time-driven moves", () => {
  it("closes a collecting board at its deadline", () => {
    const b = { status: "collecting" as const, deadlineAt: at(-1), revealAt: at(5) };
    expect(dueTransitions(b, now)).toEqual(["closed"]);
  });

  it("closes and reveals in one go when both times have passed", () => {
    const b = { status: "collecting" as const, deadlineAt: at(-5), revealAt: at(-1) };
    expect(dueTransitions(b, now)).toEqual(["closed", "revealed"]);
    expect(effectiveStatus(b, now)).toBe("revealed");
  });

  it("reveals a board with a chosen gift at reveal time", () => {
    const b = { status: "gift_chosen" as const, deadlineAt: at(-5), revealAt: at(0) };
    expect(effectiveStatus(b, now)).toBe("revealed");
  });

  it("archives 12 months after the reveal", () => {
    const b = { status: "revealed" as const, deadlineAt: at(-24 * 400), revealAt: at(-24 * 370) };
    expect(effectiveStatus(b, now)).toBe("archived");
  });

  it("leaves drafts and cancelled boards alone", () => {
    expect(dueTransitions({ status: "draft", deadlineAt: at(-5), revealAt: at(-1) }, now)).toEqual([]);
    expect(dueTransitions({ status: "cancelled", deadlineAt: at(-5), revealAt: at(-1) }, now)).toEqual([]);
  });
});

describe("posting window", () => {
  it("is open while collecting", () => {
    expect(canPost({ status: "collecting", deadlineAt: at(2), revealAt: at(4) }, now)).toBe(true);
  });

  it("allows late messages after the deadline until the reveal", () => {
    expect(canPost({ status: "collecting", deadlineAt: at(-1), revealAt: at(4) }, now)).toBe(true);
    expect(canPost({ status: "closed", deadlineAt: at(-1), revealAt: at(4) }, now)).toBe(true);
  });

  it("closes at the reveal, and is never open for drafts", () => {
    expect(canPost({ status: "closed", deadlineAt: at(-3), revealAt: at(-1) }, now)).toBe(false);
    expect(canPost({ status: "draft", deadlineAt: at(2), revealAt: at(4) }, now)).toBe(false);
  });
});

describe("My boards groups", () => {
  it("groups by status", () => {
    expect(boardGroup("draft")).toBe("active");
    expect(boardGroup("collecting")).toBe("active");
    expect(boardGroup("closed")).toBe("upcoming");
    expect(boardGroup("revealed")).toBe("past");
    expect(boardGroup("cancelled")).toBe("past");
  });
});
