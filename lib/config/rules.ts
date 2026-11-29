/**
 * Business rules and limits — docs/brief.md → "Business rules and limits".
 *
 * This is the ONLY place these numbers live. Every value is an assumption
 * until the lawyer and payments partner confirm (brief, M5).
 *
 * Money is always integer fils (AED × 100). Percentages are basis points
 * (1 bp = 0.01%) so no floats are involved.
 */

const AED = 100; // fils per dirham
const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

export const rules = {
  currency: "AED",

  contribution: {
    minFils: 10 * AED,
    maxSingleFils: 1_000 * AED,
  },

  pot: {
    /** Pot limit for an organiser's first N boards; above it the payout is held for review. */
    newOrganiserBoardCount: 3,
    newOrganiserLimitFils: 5_000 * AED,
    limitFils: 20_000 * AED,
  },

  board: {
    maxContributors: 300,
    /** Deadline: 1 hour to 60 days after publishing. */
    deadlineMinAfterPublishMs: 1 * HOUR,
    deadlineMaxAfterPublishMs: 60 * DAY,
    /** Reveal: at or after the deadline, up to 90 days later. */
    revealMaxAfterDeadlineMs: 90 * DAY,
    /** Late messages are allowed after the deadline until the reveal; late money is not. */
    lateMessagesAllowed: true,
    lateContributionsAllowed: false,
    /** Boards are archived this many months after the reveal. */
    archiveAfterRevealMonths: 12,
    /** Condolence boards are messages only; the gift pot can't be turned on. */
    giftPotDisabledOccasions: ["condolence"],
  },

  fees: {
    /** Contributor fee per payment by bank transfer or Aani. */
    bankOrAaniFlatFils: 2 * AED,
    /** Contributor fee per card payment, in basis points (350 = 3.5%). */
    cardBasisPoints: 350,
    /** Platform fee charged to the organiser. */
    organiserPlatformFeeFils: 0,
  },

  refunds: {
    /** Full refund (including fee) if cancelled before the gift is ordered. */
    fullRefundBeforeGiftOrdered: true,
    refundAfterGiftIssued: false,
  },

  leftover: {
    /** Leftover money goes on the gift card unless the organiser picks a second gift. */
    defaultAction: "add_to_gift_card",
  },

  media: {
    photoMaxBytes: 10 * 1024 * 1024,
    photoMaxDimensionPx: 2_000,
    videoMaxSeconds: 60,
    voiceMaxSeconds: 60,
    videoOrVoiceMaxBytes: 50 * 1024 * 1024,
    maxItemsPerPost: 3,
  },

  post: {
    maxChars: 1_000,
  },

  reminders: {
    maxPerPersonPerBoard: 2,
    timeZone: "Asia/Dubai",
    /** Send window in UAE local time, 24 h clock: from 09:00 up to 20:00. */
    windowStartHour: 9,
    windowEndHour: 20,
    neverOnRevealDay: true,
  },

  payoutHold: {
    /** Over this share of contributors from email domains other than the organiser's company (work boards only). */
    foreignDomainShareBasisPoints: 3_000,
    /** Board link opened from more than this many countries. */
    maxCountries: 3,
    /** Any held or blocked post on the board triggers a hold. */
    holdOnFlaggedPost: true,
    /** Organiser accounts younger than this trigger a hold. */
    newAccountAgeMs: 24 * HOUR,
    /** Organiser is told a held payout takes up to this many working days. */
    reviewWorkingDays: 1,
  },

  dataRetention: {
    archiveBoardsAfterRevealMonths: 12,
    /** Deleted boards and media are gone within this many days, backups included. */
    hardDeleteWithinDays: 30,
    /** AI call logs keep message text for this many days. */
    aiCallTextDays: 30,
  },

  ai: {
    giftSuggestions: 3,
    maxCatalogueItemsForSuggestions: 40,
    writingHelpPerContributorPerBoard: 20,
    setupCallsPerOrganiserPerHour: 10,
    draftMinWords: 20,
    draftMaxWords: 80,
    reminderMaxWords: 60,
  },

  giftVote: {
    durationMs: 24 * HOUR,
  },

  occasions: {
    /** Upcoming occasions window for companies (screen 15). */
    upcomingWindowDays: 60,
    /** Organisers get the pre-filled draft board email this many days ahead. */
    organiserNoticeDays: 7,
  },

  auth: {
    /** Minimum password length for email + password accounts. */
    passwordMinLength: 8,
  },

  security: {
    /** Board slugs: at least 10 random characters and ≥128 bits of randomness. */
    slugMinChars: 10,
    tokenMinBits: 128,
  },
} as const;

export type Rules = typeof rules;
