"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/confirm-submit";
import type { CoOrganiserState } from "../../actions";

export function AddCoOrganiserForm({
  action,
}: {
  action: (state: CoOrganiserState, formData: FormData) => Promise<CoOrganiserState>;
}) {
  const t = useTranslations("settings");
  const tForm = useTranslations("boardForm.errors");
  const [state, formAction] = useActionState(action, {});
  const message =
    state.result === "invalid" ? tForm("recipientEmailInvalid") : state.result ? t(`results.${state.result}`) : null;
  return (
    <form action={formAction} className="flex flex-col gap-2" noValidate>
      <Field id="coEmail" label={t("addLabel")} hint={t("addHint")}>
        <Input id="coEmail" name="email" type="email" inputMode="email" dir="ltr" required />
      </Field>
      <div className="flex items-center gap-3">
        <SubmitButton variant="secondary">{t("add")}</SubmitButton>
        {message ? (
          <p role="status" className={state.result === "added" ? "text-sm text-teal-600" : "text-sm text-danger-600"}>
            {message}
          </p>
        ) : null}
      </div>
    </form>
  );
}
