import { rules } from "@/lib/config/rules";

/**
 * Gift pot rules — docs/brief.md → Business rules and US-05, US-07, US-12.
 * Pure functions (no database), so every rule is unit-tested. Money is integer fils.
 */

export type ContributionError =
  | "giftPotOff"
  | "potClosed"
  | "belowMinimum"
  | "aboveMaximum"
  | "notWholeFils"
  | "tooManyContributors";

type PotBoard = {
  status: string;
  deadlineAt: Date | null;
  giftPotEnabled: boolean;
  occasion: string;
};

/** Whether this board's gift pot can be switched on (condolence boards: never). */
export function giftPotAllowedFor(occasion: string): boolean {
  return !(rules.board.giftPotDisabledOccasions as readonly string[]).includes(occasion);
}

/** Money is only accepted while the board is collecting and before the deadline (late money isn't allowed). */
export function potIsOpen(board: PotBoard, now: Date = new Date()): boolean {
  if (!board.giftPotEnabled || !giftPotAllowedFor(board.occasion)) return false;
  if (board.status !== "collecting") return false;
  if (rules.board.lateContributionsAllowed) return true;
  return !board.deadlineAt || board.deadlineAt.getTime() > now.getTime();
}

export function validateContribution(input: {
  board: PotBoard;
  amountFils: number;
  /** People who have already chipped in (succeeded or pending), not counting this person. */
  existingContributors: number;
  now?: Date;
}): ContributionError | null {
  const { board, amountFils, existingContributors, now = new Date() } = input;
  if (!board.giftPotEnabled || !giftPotAllowedFor(board.occasion)) return "giftPotOff";
  if (!potIsOpen(board, now)) return "potClosed";
  if (!Number.isSafeInteger(amountFils)) return "notWholeFils";
  if (amountFils < rules.contribution.minFils) return "belowMinimum";
  if (amountFils > rules.contribution.maxSingleFils) return "aboveMaximum";
  if (existingContributors >= rules.board.maxContributors) return "tooManyContributors";
  return null;
}

/** Pot limit for this organiser: lower for their first few boards with a gift pot. */
export function potLimitFils(previousPotBoards: number): number {
  return previousPotBoards < rules.pot.newOrganiserBoardCount ? rules.pot.newOrganiserLimitFils : rules.pot.limitFils;
}

export type PayoutHoldReason =
  | "overPotLimit"
  | "foreignDomains"
  | "manyCountries"
  | "flaggedPost"
  | "newOrganiser";

const domainOf = (email: string) => email.trim().toLowerCase().split("@")[1] ?? "";

/**
 * US-12: run before any gift is ordered. Any reason means the order is held for
 * review and the organiser is told it can take up to 1 working day.
 */
export function payoutHoldReasons(input: {
  totalFils: number;
  limitFils: number;
  /** Work boards only: the organiser's company email domain. */
  companyDomain: string | null;
  contributorEmails: string[];
  countriesSeen: number;
  hasFlaggedPost: boolean;
  organiserCreatedAt: Date;
  now?: Date;
}): PayoutHoldReason[] {
  const now = input.now ?? new Date();
  const reasons: PayoutHoldReason[] = [];
  if (input.totalFils > input.limitFils) reasons.push("overPotLimit");

  if (input.companyDomain && input.contributorEmails.length > 0) {
    const company = input.companyDomain.toLowerCase();
    const foreign = input.contributorEmails.filter((e) => domainOf(e) !== company).length;
    // More than 30% (basis points) from other domains.
    if (foreign * 10_000 > input.contributorEmails.length * rules.payoutHold.foreignDomainShareBasisPoints) {
      reasons.push("foreignDomains");
    }
  }
  if (input.countriesSeen > rules.payoutHold.maxCountries) reasons.push("manyCountries");
  if (rules.payoutHold.holdOnFlaggedPost && input.hasFlaggedPost) reasons.push("flaggedPost");
  if (now.getTime() - input.organiserCreatedAt.getTime() < rules.payoutHold.newAccountAgeMs) reasons.push("newOrganiser");
  return reasons;
}

/** Full refund (amount and fee) if cancelled before the gift is ordered; none after it's issued. */
export function refundsAllowed(giftOrdered: boolean): boolean {
  return rules.refunds.fullRefundBeforeGiftOrdered && !giftOrdered;
}

/** Money left after the gift. Goes on the gift card by default (brief → Leftover money). */
export function leftoverFils(totalFils: number, giftPriceFils: number): number {
  return Math.max(0, totalFils - giftPriceFils);
}

/** The gift card's value: by default the whole pot (the gift's price plus any leftover). */
export function giftCardValueFils(totalFils: number, giftPriceFils: number, leftoverToCard = rules.leftover.defaultAction === "add_to_gift_card"): number {
  return leftoverToCard ? Math.max(totalFils, giftPriceFils) : giftPriceFils;
}

/** Progress towards the target, 0–100 (whole percent), for the pot bar. */
export function potProgressPercent(totalFils: number, targetFils: number | null): number | null {
  if (!targetFils || targetFils <= 0) return null;
  return Math.min(100, Math.floor((totalFils * 100) / targetFils));
}
