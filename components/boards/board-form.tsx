"use client";

import { useActionState, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Check } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Field } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/confirm-submit";
import {
  designCategories,
  designsFor,
  defaultDesignFor,
  getDesign,
  occasions,
  type Occasion,
} from "@/lib/boards/designs";
import { uaeLocalToDate } from "@/lib/boards/schedule";
import { formatDateTime, formatHijri } from "@/lib/format";
import { isolate } from "@/lib/bidi";
import { cn } from "@/lib/utils";
import { giftPotAllowedFor } from "@/lib/gift-pot/rules";

export type BoardFormState = {
  errors?: Partial<Record<string, string>>;
  saved?: boolean;
};

export type BoardFormDefaults = {
  occasion: Occasion;
  recipientName: string;
  recipientEmail: string;
  title: string;
  designId: string;
  locale: "en" | "ar";
  deadline: string;
  reveal: string;
  surpriseMode: boolean;
  giftPotEnabled: boolean;
  suggestedAed: string;
  targetAed: string;
};

type Props = {
  action: (state: BoardFormState, formData: FormData) => Promise<BoardFormState>;
  defaults: BoardFormDefaults;
  submitLabel: string;
  /** New boards suggest a title from the occasion and name until the organiser types their own. */
  suggestTitle?: boolean;
  /** Once people have paid, the gift pot can't be switched off. */
  potLocked?: boolean;
};

export function BoardForm({ action, defaults, submitLabel, suggestTitle = false, potLocked = false }: Props) {
  const t = useTranslations("boardForm");
  const tOcc = useTranslations("occasions");
  const tDesign = useTranslations("designs");
  const tCat = useTranslations("designCategories");
  const uiLocale = useLocale() as "en" | "ar";
  const [state, formAction] = useActionState(action, {});

  const [occasion, setOccasion] = useState<Occasion>(defaults.occasion);
  const [recipientName, setRecipientName] = useState(defaults.recipientName);
  const [title, setTitle] = useState(defaults.title);
  const [titleTouched, setTitleTouched] = useState(!suggestTitle || defaults.title !== "");
  const [designId, setDesignId] = useState(defaults.designId);
  const [designTouched, setDesignTouched] = useState(!suggestTitle);
  const [deadline, setDeadline] = useState(defaults.deadline);
  const [reveal, setReveal] = useState(defaults.reveal);
  const [potOn, setPotOn] = useState(defaults.giftPotEnabled);
  const [suggested, setSuggested] = useState(defaults.suggestedAed);
  const potAllowed = giftPotAllowedFor(occasion);

  const suggestedTitle = recipientName.trim()
    ? t("titleSuggestion", {
        occasion: tOcc(occasion),
        name: recipientName.trim().split(/\s+/)[0]!,
      })
    : "";
  const shownTitle = titleTouched ? title : suggestedTitle;

  const available = useMemo(() => designsFor(occasion), [occasion]);
  const shownDesign = available.some((d) => d.id === designId)
    ? designId
    : defaultDesignFor(occasion);

  const err = (field: string) => {
    const code = state.errors?.[field];
    return code ? t(`errors.${code}` as "errors.generic") : null;
  };
  const hijri = (value: string) => {
    const d = uaeLocalToDate(value);
    return d ? t("hijri", { date: formatHijri(d, uiLocale) }) : null;
  };

  const deadlineDate = uaeLocalToDate(deadline);

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,400px)] lg:items-start">
      <BoardPreview
        designId={shownDesign}
        title={shownTitle || t("titlePlaceholder")}
        recipientName={recipientName.trim()}
        deadline={deadlineDate ? formatDateTime(deadlineDate, uiLocale) : null}
        suggestedAed={potOn && potAllowed ? suggested : null}
      />
      <form
        action={formAction}
        className="flex flex-col gap-6 rounded-card border bg-card p-5 sm:p-6 lg:order-first"
        noValidate
      >
        {state.errors?.form ? (
          <p
            role="alert"
            className="rounded-input bg-danger-600/10 px-3 py-2 text-sm text-danger-600"
          >
            {err("form")}
          </p>
        ) : null}

        <Field id="occasion" label={t("occasion")} error={err("occasion")}>
          <Select
            id="occasion"
            name="occasion"
            value={occasion}
            onChange={(e) => {
              const next = e.target.value as Occasion;
              setOccasion(next);
              if (!designTouched) setDesignId(defaultDesignFor(next));
            }}
          >
            {occasions.map((o) => (
              <option key={o} value={o}>
                {tOcc(o)}
              </option>
            ))}
          </Select>
        </Field>

        <Field id="recipientName" label={t("recipientName")} error={err("recipientName")}>
          <Input
            id="recipientName"
            name="recipientName"
            required
            maxLength={80}
            autoComplete="off"
            placeholder={t("recipientNamePlaceholder")}
            value={recipientName}
            onChange={(e) => setRecipientName(e.target.value)}
          />
        </Field>

        <Field id="title" label={t("title")} error={err("title")}>
          <Input
            id="title"
            name="title"
            required
            maxLength={120}
            placeholder={t("titlePlaceholder")}
            value={shownTitle}
            onChange={(e) => {
              setTitleTouched(true);
              setTitle(e.target.value);
            }}
          />
        </Field>

        <Field
          id="recipientEmail"
          label={t("recipientEmail")}
          hint={t("recipientEmailHint")}
          error={err("recipientEmail")}
        >
          <Input
            id="recipientEmail"
            name="recipientEmail"
            type="email"
            inputMode="email"
            autoComplete="off"
            dir="ltr"
            defaultValue={defaults.recipientEmail}
          />
        </Field>

        <fieldset className="flex flex-col gap-3">
          <legend className="mb-1.5 text-sm font-semibold">{t("design")}</legend>
          <input type="hidden" name="designId" value={shownDesign} />
          {designCategories
            .filter((cat) => available.some((d) => d.category === cat))
            .map((cat) => (
              <div key={cat} className="flex flex-col gap-2">
                <p className="text-sm text-ink-600">{tCat(cat)}</p>
                <div
                  className="grid grid-cols-3 gap-2 sm:grid-cols-5"
                  role="radiogroup"
                  aria-label={tCat(cat)}
                >
                  {available
                    .filter((d) => d.category === cat)
                    .map((d) => {
                      const selected = d.id === shownDesign;
                      return (
                        <button
                          key={d.id}
                          type="button"
                          role="radio"
                          aria-checked={selected}
                          data-design={d.id}
                          onClick={() => {
                            setDesignTouched(true);
                            setDesignId(d.id);
                          }}
                          className={cn(
                            "flex flex-col overflow-hidden rounded-input border-2 bg-white text-start",
                            selected ? "border-coral-700" : "border-transparent",
                          )}
                        >
                          <span className="relative block h-14 w-full" style={d.style}>
                            {selected ? (
                              <Check
                                aria-hidden
                                className="absolute end-1 top-1 size-5 rounded-full bg-coral-700 p-0.5 text-white"
                              />
                            ) : null}
                          </span>
                          <span className="px-2 py-1 text-sm">{tDesign(d.id as "calm-sand")}</span>
                        </button>
                      );
                    })}
                </div>
              </div>
            ))}
        </fieldset>

        <div className="grid gap-6 sm:grid-cols-2">
          <Field
            id="deadline"
            label={t("deadline")}
            hint={
              <>
                {t("deadlineHint")} {hijri(deadline)}
              </>
            }
            error={err("deadline")}
          >
            <Input
              id="deadline"
              name="deadline"
              type="datetime-local"
              required
              dir="ltr"
              value={deadline}
              onChange={(e) => setDeadline(e.target.value)}
            />
          </Field>
          <Field
            id="reveal"
            label={t("reveal")}
            hint={
              <>
                {t("revealHint")} {hijri(reveal)}
              </>
            }
            error={err("reveal")}
          >
            <Input
              id="reveal"
              name="reveal"
              type="datetime-local"
              required
              dir="ltr"
              value={reveal}
              onChange={(e) => setReveal(e.target.value)}
            />
          </Field>
        </div>

        <Field id="locale" label={t("language")} hint={t("languageHint")}>
          <Select id="locale" name="locale" defaultValue={defaults.locale}>
            <option value="en">{t("en")}</option>
            <option value="ar">{t("ar")}</option>
          </Select>
        </Field>

        <label className="flex min-h-11 items-start gap-3 rounded-input bg-white p-3">
          <input
            type="checkbox"
            name="surpriseMode"
            defaultChecked={defaults.surpriseMode}
            className="mt-1 size-5 shrink-0 accent-coral-700"
          />
          <span className="flex flex-col">
            <span className="font-semibold">{t("surpriseMode")}</span>
            <span className="text-sm text-ink-600">{t("surpriseModeHint")}</span>
          </span>
        </label>

        {potAllowed ? (
          <fieldset className="flex flex-col gap-3 rounded-input bg-white p-3">
            <legend className="sr-only">{t("pot.title")}</legend>
            <label className="flex min-h-11 items-start gap-3">
              <input
                type="checkbox"
                name="giftPotEnabled"
                checked={potOn}
                disabled={potLocked}
                onChange={(e) => setPotOn(e.target.checked)}
                className="mt-1 size-5 shrink-0 accent-coral-700"
                data-testid="gift-pot-toggle"
              />
              <span className="flex flex-col">
                <span className="font-semibold">{t("pot.title")}</span>
                <span className="text-sm text-ink-600">{potLocked ? t("pot.locked") : t("pot.hint")}</span>
              </span>
            </label>
            {potLocked && potOn ? <input type="hidden" name="giftPotEnabled" value="on" /> : null}
            {potOn ? (
              <div className="grid gap-4 sm:grid-cols-2">
                <Field id="suggestedAed" label={t("pot.suggested")} hint={t("pot.suggestedHint")} error={err("suggestedAed")}>
                  <Input
                    id="suggestedAed"
                    name="suggestedAed"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    dir="ltr"
                    value={suggested}
                    onChange={(e) => setSuggested(e.target.value.replace(/[^0-9]/g, ""))}
                  />
                </Field>
                <Field id="targetAed" label={t("pot.target")} hint={t("pot.targetHint")} error={err("targetAed")}>
                  <Input id="targetAed" name="targetAed" inputMode="numeric" pattern="[0-9]*" dir="ltr" defaultValue={defaults.targetAed} />
                </Field>
              </div>
            ) : null}
          </fieldset>
        ) : (
          <p className="rounded-input bg-white p-3 text-sm text-ink-600">{t("pot.condolence")}</p>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <SubmitButton pendingLabel={t("saving")} data-testid="board-save">{submitLabel}</SubmitButton>
          {state.saved ? (
            <span role="status" className="text-sm font-semibold text-teal-600">
              {t("saved")}
            </span>
          ) : null}
        </div>
      </form>
    </div>
  );
}

/**
 * Live preview of the board as contributors will see it, updating as the form
 * changes. Beside the form on wide screens; above it on phones.
 */
function BoardPreview({
  designId,
  title,
  recipientName,
  deadline,
  suggestedAed,
}: {
  designId: string;
  title: string;
  recipientName: string;
  deadline: string | null;
  suggestedAed: string | null;
}) {
  const t = useTranslations("boardForm.preview");
  const tBoard = useTranslations("board");
  return (
    <aside
      aria-label={t("label")}
      className="sticky top-0 z-10 -mx-4 bg-cream-50/95 px-4 pb-2 pt-2 backdrop-blur lg:top-4 lg:mx-0 lg:bg-transparent lg:p-0"
      data-testid="board-preview"
    >
      <p className="mb-2 hidden text-sm font-semibold text-ink-600 lg:block">{t("label")}</p>
      <div className="overflow-hidden rounded-tile border shadow-sm" style={getDesign(designId).style}>
        <div className="flex flex-col gap-3 p-3 lg:p-8">
          <div className="flex flex-col gap-1 rounded-card bg-white/85 p-3 lg:p-4">
            <p dir="auto" className="truncate text-start text-lg font-bold text-ink-900 lg:whitespace-normal lg:text-xl">
              {title}
            </p>
            {recipientName ? (
              <p className="truncate text-sm text-ink-600">{tBoard("for", { name: isolate(recipientName) })}</p>
            ) : null}
            {deadline ? (
              <p className="hidden text-sm font-semibold text-ink-900 lg:block">{tBoard("countdown", { date: deadline })}</p>
            ) : null}
            <span className="mt-1 hidden w-fit items-center rounded-full bg-coral-700 px-4 py-1.5 text-sm font-semibold text-white lg:inline-flex">
              {tBoard("addMessage")}
            </span>
            {suggestedAed !== null ? (
              <span className="hidden text-sm text-ink-600 lg:block">{t("pot", { amount: suggestedAed || "—" })}</span>
            ) : null}
          </div>
          {/* Sample messages: wide screens only, to keep the pinned phone preview short. */}
          <div aria-hidden className="hidden grid-cols-2 gap-3 lg:grid">
            <div className="rounded-card bg-white p-3 text-sm shadow-sm">
              <p>{t("sample1")}</p>
              <p className="mt-1 text-xs font-semibold text-coral-700">{t("sample1Author")}</p>
            </div>
            <div className="mt-6 rounded-card bg-white p-3 text-sm shadow-sm">
              <p>{t("sample2")}</p>
              <p className="mt-1 text-xs font-semibold text-coral-700">{t("sample2Author")}</p>
            </div>
          </div>
        </div>
      </div>
    </aside>
  );
}
