import { describe, expect, it } from "vitest";
import { rules } from "@/lib/config/rules";

describe("business rules (docs/brief.md → Business rules and limits)", () => {
  it("uses AED only", () => {
    expect(rules.currency).toBe("AED");
  });

  it("stores every money value as integer fils", () => {
    const money = [
      rules.contribution.minFils,
      rules.contribution.maxSingleFils,
      rules.pot.newOrganiserLimitFils,
      rules.pot.limitFils,
      rules.fees.bankOrAaniFlatFils,
      rules.fees.organiserPlatformFeeFils,
    ];
    for (const value of money) expect(Number.isSafeInteger(value)).toBe(true);
  });

  it("matches the brief's contribution and pot limits", () => {
    expect(rules.contribution.minFils).toBe(1_000); // AED 10
    expect(rules.contribution.maxSingleFils).toBe(100_000); // AED 1,000
    expect(rules.pot.newOrganiserLimitFils).toBe(500_000); // AED 5,000
    expect(rules.pot.limitFils).toBe(2_000_000); // AED 20,000
    expect(rules.pot.newOrganiserBoardCount).toBe(3);
    expect(rules.board.maxContributors).toBe(300);
  });

  it("matches the brief's fees", () => {
    expect(rules.fees.bankOrAaniFlatFils).toBe(200); // AED 2
    expect(rules.fees.cardBasisPoints).toBe(350); // 3.5%
    expect(rules.fees.organiserPlatformFeeFils).toBe(0);
  });

  it("matches the brief's time windows", () => {
    const hour = 3_600_000;
    expect(rules.board.deadlineMinAfterPublishMs).toBe(hour);
    expect(rules.board.deadlineMaxAfterPublishMs).toBe(60 * 24 * hour);
    expect(rules.board.revealMaxAfterDeadlineMs).toBe(90 * 24 * hour);
    expect(rules.reminders.windowStartHour).toBe(9);
    expect(rules.reminders.windowEndHour).toBe(20);
    expect(rules.reminders.maxPerPersonPerBoard).toBe(2);
    expect(rules.payoutHold.newAccountAgeMs).toBe(24 * hour);
  });

  it("matches the brief's media and post limits", () => {
    expect(rules.media.photoMaxBytes).toBe(10 * 1024 * 1024);
    expect(rules.media.photoMaxDimensionPx).toBe(2_000);
    expect(rules.media.videoMaxSeconds).toBe(60);
    expect(rules.media.voiceMaxSeconds).toBe(60);
    expect(rules.media.videoOrVoiceMaxBytes).toBe(50 * 1024 * 1024);
    expect(rules.media.maxItemsPerPost).toBe(3);
    expect(rules.post.maxChars).toBe(1_000);
  });

  it("keeps the gift pot off for condolence boards", () => {
    expect(rules.board.giftPotDisabledOccasions).toContain("condolence");
  });
});
