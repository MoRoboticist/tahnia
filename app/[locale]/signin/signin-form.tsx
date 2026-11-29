"use client";

import { useActionState, useState } from "react";
import { useTranslations } from "next-intl";
import { Mail, MailCheck } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FormError, GoogleIcon, HiddenAuthFields } from "@/components/auth/form-bits";
import {
  signInWithEmail,
  signInWithGoogle,
  signInWithPassword,
  type EmailSignInState,
  type PasswordSignInState,
} from "./actions";

type Props = { next?: string; initialError?: string };

const knownErrors = ["invalidEmail", "sendFailed", "googleFailed", "callbackFailed", "notConfigured"] as const;
type ErrorCode = (typeof knownErrors)[number];
const isErrorCode = (v: unknown): v is ErrorCode => knownErrors.includes(v as ErrorCode);

/** Sign in: email + password first; an emailed link or Google as alternatives. */
export function SignInForm({ next, initialError }: Props) {
  const t = useTranslations("signin");
  const [useLink, setUseLink] = useState(false);
  const linkError = isErrorCode(initialError) ? initialError : undefined;

  return (
    <div className="flex flex-col gap-5">
      {useLink || linkError ? <MagicLinkForm next={next} initialError={linkError} /> : <PasswordForm next={next} />}

      <div className="flex items-center gap-3 text-sm text-ink-600" aria-hidden>
        <span className="h-px flex-1 bg-border" />
        {t("or")}
        <span className="h-px flex-1 bg-border" />
      </div>

      <div className="flex flex-col gap-3">
        <form action={signInWithGoogle}>
          <HiddenAuthFields next={next} />
          <Button type="submit" variant="secondary" className="w-full">
            <GoogleIcon />
            {t("google")}
          </Button>
        </form>
        <Button type="button" variant="ghost" onClick={() => setUseLink((v) => !v)} data-testid="toggle-link">
          <Mail aria-hidden className="size-4" />
          {useLink || linkError ? t("usePassword") : t("useLink")}
        </Button>
      </div>

      <p className="text-center text-sm text-ink-600">
        {t("noAccount")}{" "}
        <Link href={next ? { pathname: "/signup", query: { next } } : "/signup"} className="font-semibold text-coral-700 underline-offset-4 hover:underline">
          {t("createAccount")}
        </Link>
      </p>
    </div>
  );
}

function PasswordForm({ next }: { next?: string }) {
  const t = useTranslations("signin");
  const [state, formAction, pending] = useActionState<PasswordSignInState, FormData>(signInWithPassword, {
    status: "idle",
  });
  return (
    <form action={formAction} className="flex flex-col gap-3" noValidate>
      <HiddenAuthFields next={next} />
      {state.status === "error" ? <FormError>{t(`password.errors.${state.code}`)}</FormError> : null}
      <Label htmlFor="email">{t("emailLabel")}</Label>
      <Input id="email" name="email" type="email" inputMode="email" autoComplete="username" dir="ltr" required placeholder={t("emailPlaceholder")} />
      <div className="flex items-center justify-between gap-2">
        <Label htmlFor="password">{t("password.label")}</Label>
        <Link href="/forgot-password" className="text-sm font-semibold text-coral-700 underline-offset-4 hover:underline">
          {t("forgotPassword")}
        </Link>
      </div>
      <Input id="password" name="password" type="password" autoComplete="current-password" dir="ltr" required />
      <Button type="submit" disabled={pending} data-testid="signin-submit">
        {t("password.submit")}
      </Button>
    </form>
  );
}

function MagicLinkForm({ next, initialError }: { next?: string; initialError?: string }) {
  const t = useTranslations("signin");
  const [state, formAction, pending] = useActionState<EmailSignInState, FormData>(signInWithEmail, { status: "idle" });

  if (state.status === "sent") {
    return (
      <div className="flex flex-col items-center gap-3 rounded-card bg-cream-50 p-5 text-center" role="status">
        <MailCheck aria-hidden className="size-10 text-teal-600" />
        <h2 className="text-lg font-semibold">{t("checkEmailTitle")}</h2>
        <p className="text-ink-600">{t("checkEmailBody", { email: state.email })}</p>
        <p className="text-sm text-ink-600">{t("checkEmailTip")}</p>
      </div>
    );
  }

  const errorCode = state.status === "error" ? state.code : isErrorCode(initialError) ? initialError : null;
  return (
    <form action={formAction} className="flex flex-col gap-3" noValidate>
      <HiddenAuthFields next={next} />
      {errorCode ? <FormError>{t(`errors.${errorCode}`)}</FormError> : null}
      <Label htmlFor="link-email">{t("emailLabel")}</Label>
      <Input id="link-email" name="email" type="email" inputMode="email" autoComplete="email" dir="ltr" required placeholder={t("emailPlaceholder")} />
      <Button type="submit" disabled={pending}>
        {pending ? t("sending") : t("sendLink")}
      </Button>
      <p className="text-sm text-ink-600">{t("linkHint")}</p>
    </form>
  );
}
