import { z } from "zod";
import { rules } from "@/lib/config/rules";
import { designIds, occasions, type Occasion } from "./designs";
import { uaeLocalToDate, validateSchedule, type ScheduleError } from "./schedule";

/** Fields an organiser fills in on the New board form and in Settings. */
export const boardFormSchema = z.object({
  occasion: z.enum(occasions as [Occasion, ...Occasion[]]),
  recipientName: z.string().trim().min(1, "recipientNameRequired").max(80, "recipientNameTooLong"),
  recipientEmail: z
    .union([z.literal(""), z.email("recipientEmailInvalid")])
    .transform((v) => (v === "" ? null : v.toLowerCase())),
  title: z.string().trim().min(1, "titleRequired").max(120, "titleTooLong"),
  designId: z.enum(designIds as [string, ...string[]]),
  locale: z.enum(["en", "ar"]),
  deadline: z.string(),
  reveal: z.string(),
  surpriseMode: z.boolean(),
  giftPotEnabled: z.boolean(),
  /** Whole dirhams as typed; converted to fils. Empty = none. */
  suggestedAed: z.string().trim(),
  targetAed: z.string().trim(),
});

export type BoardFormInput = z.input<typeof boardFormSchema>;

export type BoardFormValues = Omit<z.output<typeof boardFormSchema>, "deadline" | "reveal" | "suggestedAed" | "targetAed"> & {
  deadlineAt: Date;
  revealAt: Date;
  suggestedAmountFils: number | null;
  targetAmountFils: number | null;
};

export type BoardFormError =
  | "recipientNameRequired"
  | "recipientNameTooLong"
  | "recipientEmailInvalid"
  | "titleRequired"
  | "titleTooLong"
  | "invalid"
  | "suggestedAmountRange"
  | "targetAmountInvalid"
  | ScheduleError;

export type BoardFormResult =
  | { ok: true; values: BoardFormValues }
  | { ok: false; errors: Partial<Record<string, BoardFormError>> };

/** Read a board form from FormData (checkbox → boolean). */
export function boardFormFromFormData(formData: FormData): BoardFormInput {
  const s = (k: string) => String(formData.get(k) ?? "");
  return {
    occasion: s("occasion") as Occasion,
    recipientName: s("recipientName"),
    recipientEmail: s("recipientEmail"),
    title: s("title"),
    designId: s("designId"),
    locale: s("locale") as "en" | "ar",
    deadline: s("deadline"),
    reveal: s("reveal"),
    surpriseMode: formData.get("surpriseMode") === "on",
    giftPotEnabled: formData.get("giftPotEnabled") === "on",
    suggestedAed: s("suggestedAed"),
    targetAed: s("targetAed"),
  };
}

/**
 * Validate the form. Schedule checks run against `publishAt` (now for a new or
 * draft board; the original publish time doesn't matter once it's collecting,
 * so settings changes use now too).
 */
export function parseBoardForm(input: BoardFormInput, publishAt: Date = new Date()): BoardFormResult {
  const parsed = boardFormSchema.safeParse(input);
  const errors: Partial<Record<string, BoardFormError>> = {};
  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? "form");
      errors[key] ??= (issue.message as BoardFormError) || "invalid";
      if (!/^[a-zA-Z]+$/.test(errors[key]!)) errors[key] = "invalid";
    }
  }
  const deadlineAt = uaeLocalToDate(input.deadline);
  const revealAt = uaeLocalToDate(input.reveal);
  for (const e of validateSchedule({ deadlineAt, revealAt }, publishAt)) {
    const field = e.startsWith("deadline") ? "deadline" : "reveal";
    errors[field] ??= e;
  }
  // Gift pot amounts: whole dirhams. The suggested share must be a valid contribution.
  const wholeAed = (v: string) => (/^\d{1,7}$/.test(v) ? Number(v) * 100 : v === "" ? null : NaN);
  const potOn = input.giftPotEnabled && giftPotAllowed(input.occasion);
  const suggestedAmountFils = potOn ? wholeAed(input.suggestedAed) : null;
  const targetAmountFils = potOn ? wholeAed(input.targetAed) : null;
  if (potOn) {
    if (
      suggestedAmountFils === null ||
      Number.isNaN(suggestedAmountFils) ||
      suggestedAmountFils < rules.contribution.minFils ||
      suggestedAmountFils > rules.contribution.maxSingleFils
    ) {
      errors.suggestedAed = "suggestedAmountRange";
    }
    if (targetAmountFils !== null && (Number.isNaN(targetAmountFils) || targetAmountFils <= 0)) {
      errors.targetAed = "targetAmountInvalid";
    }
  }
  if (!parsed.success || Object.keys(errors).length > 0) return { ok: false, errors };
  const { deadline: _d, reveal: _r, suggestedAed: _s, targetAed: _t, ...rest } = parsed.data;
  void _d;
  void _r;
  void _s;
  void _t;
  return {
    ok: true,
    values: {
      ...rest,
      giftPotEnabled: potOn,
      suggestedAmountFils,
      targetAmountFils,
      deadlineAt: deadlineAt!,
      revealAt: revealAt!,
    },
  };
}

/** Condolence boards are messages only; the gift pot can't be turned on (brief → Business rules). */
export function giftPotAllowed(occasion: Occasion): boolean {
  return !(rules.board.giftPotDisabledOccasions as readonly string[]).includes(occasion);
}
