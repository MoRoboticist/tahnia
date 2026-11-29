import { describe, expect, it } from "vitest";
import { designs, defaultDesignFor, designsFor, occasions } from "@/lib/boards/designs";
import { giftPotAllowed, parseBoardForm, type BoardFormInput } from "@/lib/boards/form";
import { dateToUaeLocal, uaeLocalToDate, validateSchedule } from "@/lib/boards/schedule";

const now = new Date("2026-12-01T08:00:00Z"); // 12:00 in the UAE

const valid: BoardFormInput = {
  occasion: "farewell",
  recipientName: "Sara",
  recipientEmail: "",
  title: "Farewell, Sara!",
  designId: "workplace-confetti",
  locale: "en",
  deadline: "2026-12-04T12:00",
  reveal: "2026-12-05T09:00",
  surpriseMode: true,
  giftPotEnabled: false,
  suggestedAed: "",
  targetAed: "",
};

describe("UAE time", () => {
  it("reads datetime-local values as UAE time (+04:00)", () => {
    expect(uaeLocalToDate("2026-12-04T12:00")?.toISOString()).toBe("2026-12-04T08:00:00.000Z");
    expect(dateToUaeLocal(new Date("2026-12-04T08:00:00Z"))).toBe("2026-12-04T12:00");
    expect(uaeLocalToDate("not a date")).toBeNull();
  });
});

describe("schedule rules", () => {
  const h = 3_600_000;
  const t = (hours: number) => new Date(now.getTime() + hours * h);

  it("needs the deadline 1 hour to 60 days after publishing", () => {
    expect(validateSchedule({ deadlineAt: t(0.5), revealAt: t(2) }, now)).toContain("deadlineTooSoon");
    expect(validateSchedule({ deadlineAt: t(61 * 24), revealAt: t(62 * 24) }, now)).toContain("deadlineTooLate");
    expect(validateSchedule({ deadlineAt: t(1), revealAt: t(1) }, now)).toEqual([]);
  });

  it("needs the reveal at or after the deadline, up to 90 days later", () => {
    expect(validateSchedule({ deadlineAt: t(24), revealAt: t(23) }, now)).toContain("revealBeforeDeadline");
    expect(validateSchedule({ deadlineAt: t(24), revealAt: t(24 + 91 * 24) }, now)).toContain("revealTooLate");
  });
});

describe("board form", () => {
  it("accepts a valid board", () => {
    const result = parseBoardForm(valid, now);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.values.recipientEmail).toBeNull();
      expect(result.values.deadlineAt.toISOString()).toBe("2026-12-04T08:00:00.000Z");
    }
  });

  it("reports field errors with message keys", () => {
    const result = parseBoardForm({ ...valid, title: " ", recipientEmail: "nope", reveal: "2026-12-03T09:00" }, now);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.title).toBe("titleRequired");
      expect(result.errors.recipientEmail).toBe("recipientEmailInvalid");
      expect(result.errors.reveal).toBe("revealBeforeDeadline");
    }
  });

  it("refuses unknown designs", () => {
    const result = parseBoardForm({ ...valid, designId: "copyrighted-cartoon" }, now);
    expect(result.ok).toBe(false);
  });
});

describe("gift pot settings", () => {
  it("needs a suggested share between AED 10 and AED 1,000 when the pot is on", () => {
    const on = { ...valid, giftPotEnabled: true };
    const good = parseBoardForm({ ...on, suggestedAed: "50", targetAed: "1250" }, now);
    expect(good.ok && good.values.suggestedAmountFils).toBe(5_000);
    expect(good.ok && good.values.targetAmountFils).toBe(125_000);
    for (const bad of ["", "5", "1001", "12.5", "abc"]) {
      const result = parseBoardForm({ ...on, suggestedAed: bad }, now);
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.errors.suggestedAed).toBe("suggestedAmountRange");
    }
  });

  it("allows no target, but not a zero or negative one", () => {
    const on = { ...valid, giftPotEnabled: true, suggestedAed: "50" };
    expect(parseBoardForm({ ...on, targetAed: "" }, now).ok).toBe(true);
    expect(parseBoardForm({ ...on, targetAed: "0" }, now).ok).toBe(false);
  });

  it("ignores amounts when the pot is off, and never turns it on for condolence boards", () => {
    const off = parseBoardForm({ ...valid, suggestedAed: "5" }, now);
    expect(off.ok && off.values.suggestedAmountFils).toBeNull();
    const condolence = parseBoardForm({ ...valid, occasion: "condolence", designId: "calm-condolence", giftPotEnabled: true, suggestedAed: "50" }, now);
    expect(condolence.ok && condolence.values.giftPotEnabled).toBe(false);
  });
});

describe("designs", () => {
  it("has 20 designs with unique IDs across the four groups", () => {
    expect(designs).toHaveLength(20);
    expect(new Set(designs.map((d) => d.id)).size).toBe(20);
    for (const category of ["workplace", "celebration", "seasonal", "calm"]) {
      expect(designs.some((d) => d.category === category)).toBe(true);
    }
  });

  it("has a default design for every occasion", () => {
    for (const o of occasions) expect(designs.map((d) => d.id)).toContain(defaultDesignFor(o));
  });

  it("only offers calm designs for condolence boards, which can't have a gift pot", () => {
    expect(designsFor("condolence").every((d) => d.category === "calm")).toBe(true);
    expect(giftPotAllowed("condolence")).toBe(false);
    expect(giftPotAllowed("farewell")).toBe(true);
  });
});
