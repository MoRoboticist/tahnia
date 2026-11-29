"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { CreditCard, Landmark, Lock } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/confirm-submit";
import { contributorFeeFils, formatAed, type PaymentMethod } from "@/lib/money";
import { rules } from "@/lib/config/rules";
import { cn } from "@/lib/utils";
import type { ChipInState } from "@/app/[locale]/b/[slug]/pay/actions";

const STORE = "tahnia_contributor";

/** US-05: amount (suggested preset), payment method, fee shown before paying, privacy choice. */
export function ChipInForm({
  action,
  suggestedFils,
}: {
  action: (state: ChipInState, formData: FormData) => Promise<ChipInState>;
  suggestedFils: number | null;
}) {
  const t = useTranslations("chipIn");
  const locale = useLocale() as "en" | "ar";
  const [state, formAction] = useActionState(action, {});
  const [aed, setAed] = useState(suggestedFils ? String(suggestedFils / 100) : "");
  const [method, setMethod] = useState<PaymentMethod>("card");
  const nameRef = useRef<HTMLInputElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);

  // Same remembered name and email as the message composer.
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORE) ?? "{}") as { name?: string; email?: string };
      if (saved.name && nameRef.current && !nameRef.current.value) nameRef.current.value = saved.name;
      if (saved.email && emailRef.current && !emailRef.current.value) emailRef.current.value = saved.email;
    } catch {
      /* storage unavailable */
    }
  }, []);

  const amountFils = /^\d{1,6}$/.test(aed) ? Number(aed) * 100 : 0;
  const valid = amountFils >= rules.contribution.minFils && amountFils <= rules.contribution.maxSingleFils;
  const feeFils = valid ? contributorFeeFils(amountFils, method) : 0;
  const quick = [suggestedFils ? suggestedFils / 100 : null, 25, 50, 100].filter((v, i, a): v is number => v !== null && a.indexOf(v) === i).slice(0, 4);

  return (
    <form action={formAction} className="flex flex-col gap-5" noValidate>
      <input type="hidden" name="locale" value={locale} />
      {state.error ? (
        <p role="alert" className="rounded-input bg-danger-600/10 px-3 py-2 text-sm text-danger-600">
          {t(`errors.${state.error}`)}
        </p>
      ) : null}

      <Field id="amountAed" label={t("amount")} hint={t("amountHint")}>
        <div className="flex items-center gap-2">
          <span className="text-lg font-semibold text-ink-600">{t("aed")}</span>
          <Input
            id="amountAed"
            name="amountAed"
            inputMode="numeric"
            pattern="[0-9]*"
            dir="ltr"
            value={aed}
            onChange={(e) => setAed(e.target.value.replace(/[^0-9]/g, "").slice(0, 6))}
            className="text-lg font-semibold"
          />
        </div>
      </Field>
      <div className="flex flex-wrap gap-2" aria-label={t("quickAmounts")}>
        {quick.map((v) => (
          <button
            key={v}
            type="button"
            onClick={() => setAed(String(v))}
            className={cn("min-h-11 rounded-full border px-4 text-sm font-semibold", aed === String(v) ? "border-coral-700 bg-cream-50 text-coral-700" : "bg-white")}
          >
            {formatAed(v * 100, locale)}
          </button>
        ))}
      </div>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-sm font-semibold">{t("method")}</legend>
        {(["card", "aani"] as const).map((m) => (
          <label
            key={m}
            className={cn("flex min-h-11 cursor-pointer items-center gap-3 rounded-input border bg-white p-3", method === m ? "border-coral-700" : "")}
          >
            <input type="radio" name="method" value={m} checked={method === m} onChange={() => setMethod(m)} className="size-5 accent-coral-700" />
            {m === "card" ? <CreditCard aria-hidden className="size-5 text-ink-600" /> : <Landmark aria-hidden className="size-5 text-ink-600" />}
            <span className="flex flex-1 flex-col">
              <span className="font-semibold">{t(`methods.${m}`)}</span>
              <span className="text-sm text-ink-600">{t(`methods.${m}Fee`)}</span>
            </span>
          </label>
        ))}
      </fieldset>

      <dl className="grid grid-cols-2 gap-1 rounded-card bg-cream-50 p-4" data-testid="fee-summary">
        <dt className="text-ink-600">{t("contribution")}</dt>
        <dd className="text-end font-semibold">{valid ? formatAed(amountFils, locale) : "—"}</dd>
        <dt className="text-ink-600">{t("fee")}</dt>
        <dd className="text-end font-semibold">{valid ? formatAed(feeFils, locale) : "—"}</dd>
        <dt className="font-semibold">{t("total")}</dt>
        <dd className="text-end text-lg font-bold">{valid ? formatAed(amountFils + feeFils, locale) : "—"}</dd>
      </dl>

      <Field id="name" label={t("name")}>
        <Input id="name" name="name" ref={nameRef} autoComplete="name" required maxLength={80} />
      </Field>
      <Field id="email" label={t("email")} hint={t("emailHint")}>
        <Input id="email" name="email" ref={emailRef} type="email" inputMode="email" autoComplete="email" dir="ltr" required />
      </Field>

      <label className="flex min-h-11 items-start gap-3 rounded-input bg-white p-3">
        <input type="checkbox" name="showAmount" className="mt-1 size-5 shrink-0 accent-coral-700" />
        <span className="flex flex-col">
          <span className="font-semibold">{t("showAmount")}</span>
          <span className="text-sm text-ink-600">{t("showAmountHint")}</span>
        </span>
      </label>

      <SubmitButton disabled={!valid} pendingLabel={t("redirecting")} data-testid="pay-submit">
        <Lock aria-hidden className="size-4" />
        {valid ? t("pay", { total: formatAed(amountFils + feeFils, locale) }) : t("payPlain")}
      </SubmitButton>
      <p className="text-sm text-ink-600">{t("secureNote")}</p>
    </form>
  );
}
