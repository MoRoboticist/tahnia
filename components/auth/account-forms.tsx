"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { MailCheck } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { rules } from "@/lib/config/rules";
import {
  requestPasswordReset,
  signUp,
  updatePassword,
  type ResetRequestState,
  type SignUpState,
  type UpdatePasswordState,
} from "@/app/[locale]/signin/actions";
import { FormError, HiddenAuthFields } from "./form-bits";

function CheckInbox({ title, body, tip }: { title: string; body: string; tip: string }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-card bg-cream-50 p-5 text-center" role="status">
      <MailCheck aria-hidden className="size-10 text-teal-600" />
      <h2 className="text-lg font-semibold">{title}</h2>
      <p className="text-ink-600">{body}</p>
      <p className="text-sm text-ink-600">{tip}</p>
    </div>
  );
}

/** Create an account with name, email and password. */
export function SignUpForm({ next }: { next?: string }) {
  const t = useTranslations("signup");
  const tSignin = useTranslations("signin");
  const [state, formAction, pending] = useActionState<SignUpState, FormData>(signUp, { status: "idle" });

  if (state.status === "confirm") {
    return <CheckInbox title={t("confirmTitle")} body={t("confirmBody", { email: state.email })} tip={tSignin("checkEmailTip")} />;
  }
  return (
    <div className="flex flex-col gap-5">
      <form action={formAction} className="flex flex-col gap-3" noValidate>
        <HiddenAuthFields next={next} />
        {state.status === "error" ? (
          <FormError>{t(`errors.${state.code}`, { min: rules.auth.passwordMinLength })}</FormError>
        ) : null}
        <Label htmlFor="name">{t("name")}</Label>
        <Input id="name" name="name" autoComplete="name" required maxLength={80} />
        <Label htmlFor="email">{tSignin("emailLabel")}</Label>
        <Input id="email" name="email" type="email" inputMode="email" autoComplete="email" dir="ltr" required placeholder={tSignin("emailPlaceholder")} />
        <Label htmlFor="password">{tSignin("password.label")}</Label>
        <Input id="password" name="password" type="password" autoComplete="new-password" dir="ltr" required minLength={rules.auth.passwordMinLength} aria-describedby="password-hint" />
        <p id="password-hint" className="text-sm text-ink-600">
          {t("passwordHint", { min: rules.auth.passwordMinLength })}
        </p>
        <Button type="submit" disabled={pending} data-testid="signup-submit">
          {t("submit")}
        </Button>
      </form>
      <p className="text-center text-sm text-ink-600">
        {t("haveAccount")}{" "}
        <Link href={next ? { pathname: "/signin", query: { next } } : "/signin"} className="font-semibold text-coral-700 underline-offset-4 hover:underline">
          {t("signIn")}
        </Link>
      </p>
    </div>
  );
}

/** "Forgot password?": email a reset link. */
export function ForgotPasswordForm() {
  const t = useTranslations("forgotPassword");
  const tSignin = useTranslations("signin");
  const [state, formAction, pending] = useActionState<ResetRequestState, FormData>(requestPasswordReset, { status: "idle" });

  if (state.status === "sent") {
    return <CheckInbox title={t("sentTitle")} body={t("sentBody", { email: state.email })} tip={tSignin("checkEmailTip")} />;
  }
  return (
    <div className="flex flex-col gap-5">
      <form action={formAction} className="flex flex-col gap-3" noValidate>
        <HiddenAuthFields />
        {state.status === "error" ? <FormError>{tSignin(`errors.${state.code}`)}</FormError> : null}
        <Label htmlFor="email">{tSignin("emailLabel")}</Label>
        <Input id="email" name="email" type="email" inputMode="email" autoComplete="email" dir="ltr" required placeholder={tSignin("emailPlaceholder")} />
        <Button type="submit" disabled={pending}>
          {t("submit")}
        </Button>
      </form>
      <p className="text-center text-sm">
        <Link href="/signin" className="font-semibold text-coral-700 underline-offset-4 hover:underline">
          {t("back")}
        </Link>
      </p>
    </div>
  );
}

/** Set a new password after following the reset link. */
export function ResetPasswordForm() {
  const t = useTranslations("resetPassword");
  const [state, formAction, pending] = useActionState<UpdatePasswordState, FormData>(updatePassword, { status: "idle" });
  return (
    <form action={formAction} className="flex flex-col gap-3" noValidate>
      <HiddenAuthFields />
      {state.status === "error" ? <FormError>{t(`errors.${state.code}`, { min: rules.auth.passwordMinLength })}</FormError> : null}
      <Label htmlFor="password">{t("newPassword")}</Label>
      <Input id="password" name="password" type="password" autoComplete="new-password" dir="ltr" required minLength={rules.auth.passwordMinLength} />
      <Label htmlFor="confirm">{t("confirmPassword")}</Label>
      <Input id="confirm" name="confirm" type="password" autoComplete="new-password" dir="ltr" required />
      <p className="text-sm text-ink-600">{t("hint", { min: rules.auth.passwordMinLength })}</p>
      <Button type="submit" disabled={pending}>
        {t("submit")}
      </Button>
    </form>
  );
}
