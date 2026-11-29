import { describe, expect, it } from "vitest";
import {
  giftCardValueFils,
  giftPotAllowedFor,
  leftoverFils,
  payoutHoldReasons,
  potIsOpen,
  potLimitFils,
  potProgressPercent,
  refundsAllowed,
  validateContribution,
} from "@/lib/gift-pot/rules";

const now = new Date("2026-12-01T08:00:00Z");
const hour = 3_600_000;
const open = { status: "collecting", deadlineAt: new Date(now.getTime() + 24 * hour), giftPotEnabled: true, occasion: "farewell" };

describe("chipping in (US-05, Business rules)", () => {
  it("accepts AED 10 to AED 1,000 while collecting", () => {
    expect(validateContribution({ board: open, amountFils: 1_000, existingContributors: 0, now })).toBeNull();
    expect(validateContribution({ board: open, amountFils: 100_000, existingContributors: 0, now })).toBeNull();
  });

  it("refuses less than AED 10 or more than AED 1,000", () => {
    expect(validateContribution({ board: open, amountFils: 999, existingContributors: 0, now })).toBe("belowMinimum");
    expect(validateContribution({ board: open, amountFils: 100_001, existingContributors: 0, now })).toBe("aboveMaximum");
    expect(validateContribution({ board: open, amountFils: 10.5, existingContributors: 0, now })).toBe("notWholeFils");
  });

  it("refuses late money after the deadline, and closed or drafted boards", () => {
    const late = { ...open, deadlineAt: new Date(now.getTime() - hour) };
    expect(validateContribution({ board: late, amountFils: 5_000, existingContributors: 0, now })).toBe("potClosed");
    expect(validateContribution({ board: { ...open, status: "closed" }, amountFils: 5_000, existingContributors: 0, now })).toBe("potClosed");
    expect(potIsOpen({ ...open, status: "draft" }, now)).toBe(false);
  });

  it("caps a board at 300 contributors", () => {
    expect(validateContribution({ board: open, amountFils: 5_000, existingContributors: 299, now })).toBeNull();
    expect(validateContribution({ board: open, amountFils: 5_000, existingContributors: 300, now })).toBe("tooManyContributors");
  });

  it("never takes money for condolence boards or boards without a pot", () => {
    expect(giftPotAllowedFor("condolence")).toBe(false);
    expect(validateContribution({ board: { ...open, occasion: "condolence" }, amountFils: 5_000, existingContributors: 0, now })).toBe("giftPotOff");
    expect(validateContribution({ board: { ...open, giftPotEnabled: false }, amountFils: 5_000, existingContributors: 0, now })).toBe("giftPotOff");
  });
});

describe("pot limits", () => {
  it("is AED 5,000 for an organiser's first 3 pot boards, then AED 20,000", () => {
    expect(potLimitFils(0)).toBe(500_000);
    expect(potLimitFils(2)).toBe(500_000);
    expect(potLimitFils(3)).toBe(2_000_000);
  });
});

describe("payout checks (US-12)", () => {
  const base = {
    totalFils: 100_000,
    limitFils: 500_000,
    companyDomain: null,
    contributorEmails: ["a@x.ae", "b@x.ae"],
    countriesSeen: 1,
    hasFlaggedPost: false,
    organiserCreatedAt: new Date(now.getTime() - 48 * hour),
    now,
  };

  it("passes an ordinary board", () => {
    expect(payoutHoldReasons(base)).toEqual([]);
  });

  it("holds a pot above the limit", () => {
    expect(payoutHoldReasons({ ...base, totalFils: 500_001 })).toContain("overPotLimit");
  });

  it("holds work boards with over 30% of contributors from other email domains", () => {
    const emails = Array.from({ length: 10 }, (_, i) => `${i}@co.ae`);
    const withOutside = (n: number) => emails.map((e, i) => (i < n ? e.replace("co.ae", "gmail.com") : e));
    expect(payoutHoldReasons({ ...base, companyDomain: "co.ae", contributorEmails: withOutside(1) })).toEqual([]); // 10%
    expect(payoutHoldReasons({ ...base, companyDomain: "co.ae", contributorEmails: withOutside(4) })).toContain("foreignDomains"); // 40%
    // Exactly 30% is not "over 30%".
    expect(payoutHoldReasons({ ...base, companyDomain: "co.ae", contributorEmails: withOutside(3) })).not.toContain("foreignDomains");
  });

  it("ignores email domains on personal boards", () => {
    expect(payoutHoldReasons({ ...base, contributorEmails: ["a@gmail.com", "b@yahoo.com"] })).toEqual([]);
  });

  it("holds when opened from more than 3 countries, with a flagged post, or for a new organiser", () => {
    expect(payoutHoldReasons({ ...base, countriesSeen: 4 })).toEqual(["manyCountries"]);
    expect(payoutHoldReasons({ ...base, countriesSeen: 3 })).toEqual([]);
    expect(payoutHoldReasons({ ...base, hasFlaggedPost: true })).toEqual(["flaggedPost"]);
    expect(payoutHoldReasons({ ...base, organiserCreatedAt: new Date(now.getTime() - 23 * hour) })).toEqual(["newOrganiser"]);
  });
});

describe("refunds, leftovers and progress", () => {
  it("refunds everything before the gift is ordered, nothing after", () => {
    expect(refundsAllowed(false)).toBe(true);
    expect(refundsAllowed(true)).toBe(false);
  });

  it("puts leftover money on the gift card by default", () => {
    expect(leftoverFils(120_000, 100_000)).toBe(20_000);
    expect(leftoverFils(90_000, 100_000)).toBe(0);
    expect(giftCardValueFils(120_000, 100_000)).toBe(120_000);
    expect(giftCardValueFils(120_000, 100_000, false)).toBe(100_000);
  });

  it("shows whole-percent progress towards a target, capped at 100", () => {
    expect(potProgressPercent(25_000, 100_000)).toBe(25);
    expect(potProgressPercent(150_000, 100_000)).toBe(100);
    expect(potProgressPercent(25_000, null)).toBeNull();
  });
});
