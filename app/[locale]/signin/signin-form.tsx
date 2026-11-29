"use client";

import { useActionState, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { KeyRound, Mail, MailCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import {
  signInWithEmail,
  signInWithGoogle,
  signInWithPassword,
  type EmailSignInState,
  type PasswordSignInState,
} from "./actions";

type Props = { next?: string; initialError?: string; passwordEnabled?: boolean };

const knownErrors = ["invalidEmail", "sendFailed", "googleFailed", "callbackFailed", "notConfigured"] as const;
type ErrorCode = (typeof knownErrors)[number];
const isErrorCode = (v: unknown): v is ErrorCode => knownErrors.includes(v as ErrorCode);

/**
 * Sign in or create an account: they're the same step with a magic link or Google.
 * When test accounts are switched on (ENABLE_PASSWORD_SIGNIN=1), a Password tab appears.
 */
export function SignInForm({ next, initialError, passwordEnabled = false }: Props) {
  const t = useTranslations("signin");
  const [tab, setTab] = useState<"link" | "password">("link");

  return (
    <div className="flex flex-col gap-5">
      {passwordEnabled ? (
        <div role="tablist" aria-label={t("methodLabel")} className="grid grid-cols-2 gap-1 rounded-full bg-cream-50 p-1">
          {(["link", "password"] as const).map((key) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={tab === key}
              aria-controls={`signin-${key}`}
              onClick={() => setTab(key)}
              className={cn(
                "flex min-h-11 items-center justify-center gap-2 rounded-full text-sm font-semibold",
                tab === key ? "bg-white text-ink-900 shadow-sm" : "text-ink-600",
              )}
              data-testid={`tab-${key}`}
            >
              {key === "link" ? <Mail aria-hidden className="size-4" /> : <KeyRound aria-hidden className="size-4" />}
              {key === "link" ? t("tabs.link") : t("tabs.password")}
            </button>
          ))}
        </div>
      ) : null}

      {tab === "link" ? (
        <div id="signin-link" role={passwordEnabled ? "tabpanel" : undefined} className="flex flex-col gap-5">
          <MagicLinkForm next={next} initialError={initialError} />
          <div className="flex items-center gap-3 text-sm text-ink-600" aria-hidden>
            <span className="h-px flex-1 bg-border" />
            {t("or")}
            <span className="h-px flex-1 bg-border" />
          </div>
          <GoogleForm next={next} />
        </div>
      ) : (
        <div id="signin-password" role="tabpanel">
          <PasswordForm next={next} />
        </div>
      )}
    </div>
  );
}

function HiddenFields({ next }: { next?: string }) {
  const locale = useLocale();
  return (
    <>
      <input type="hidden" name="locale" value={locale} />
      {next ? <input type="hidden" name="next" value={next} /> : null}
    </>
  );
}

function ErrorMessage({ children }: { children: React.ReactNode }) {
  return (
    <p role="alert" className="rounded-input bg-danger-600/10 px-3 py-2 text-sm text-danger-600">
      {children}
    </p>
  );
}

function MagicLinkForm({ next, initialError }: { next?: string; initialError?: string }) {
  const t = useTranslations("signin");
  const [state, formAction, pending] = useActionState<EmailSignInState, FormData>(signInWithEmail, { status: "idle" });
  const [dismissedSent, setDismissedSent] = useState(false);

  if (state.status === "sent" && !dismissedSent) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-card bg-cream-50 p-5 text-center" role="status">
        <MailCheck aria-hidden className="size-10 text-teal-600" />
        <h2 className="text-lg font-semibold">{t("checkEmailTitle")}</h2>
        <p className="text-ink-600">{t("checkEmailBody", { email: state.email })}</p>
        <p className="text-sm text-ink-600">{t("checkEmailTip")}</p>
        <Button variant="ghost" onClick={() => setDismissedSent(true)}>
          {t("useAnotherEmail")}
        </Button>
      </div>
    );
  }

  const errorCode = state.status === "error" ? state.code : isErrorCode(initialError) ? initialError : null;
  return (
    <form action={formAction} className="flex flex-col gap-3" noValidate>
      <HiddenFields next={next} />
      {errorCode ? <ErrorMessage>{t(`errors.${errorCode}`)}</ErrorMessage> : null}
      <Label htmlFor="email">{t("emailLabel")}</Label>
      <Input
        id="email"
        name="email"
        type="email"
        inputMode="email"
        autoComplete="email"
        dir="ltr"
        required
        placeholder={t("emailPlaceholder")}
        aria-invalid={errorCode === "invalidEmail" || undefined}
      />
      <Button type="submit" disabled={pending}>
        {pending ? t("sending") : t("sendLink")}
      </Button>
      <p className="text-sm text-ink-600">{t("linkHint")}</p>
    </form>
  );
}

function GoogleForm({ next }: { next?: string }) {
  const t = useTranslations("signin");
  return (
    <form action={signInWithGoogle}>
      <HiddenFields next={next} />
      <Button type="submit" variant="secondary" className="w-full">
        <GoogleIcon />
        {t("google")}
      </Button>
    </form>
  );
}

/** Test accounts only: shown when ENABLE_PASSWORD_SIGNIN=1. */
function PasswordForm({ next }: { next?: string }) {
  const t = useTranslations("signin");
  const [state, formAction, pending] = useActionState<PasswordSignInState, FormData>(signInWithPassword, {
    status: "idle",
  });
  return (
    <form action={formAction} className="flex flex-col gap-3" noValidate>
      <HiddenFields next={next} />
      <p className="text-sm text-ink-600">{t("password.hint")}</p>
      {state.status === "error" ? <ErrorMessage>{t(`password.errors.${state.code}`)}</ErrorMessage> : null}
      <Label htmlFor="pw-email">{t("emailLabel")}</Label>
      <Input id="pw-email" name="email" type="email" inputMode="email" autoComplete="username" dir="ltr" required />
      <Label htmlFor="pw-password">{t("password.label")}</Label>
      <Input id="pw-password" name="password" type="password" autoComplete="current-password" dir="ltr" required />
      <Button type="submit" disabled={pending}>
        {t("password.submit")}
      </Button>
    </form>
  );
}

function GoogleIcon() {
  // Google's "G" must keep its own colours (brand guidelines), so it's the one place with raw fills.
  return (
    <svg viewBox="0 0 24 24" aria-hidden className="size-5">
      <path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.2-2.1 3.5-5.1 3.5-8.8z" />
      <path fill="#34A853" d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.1 0-5.8-2.1-6.7-5H1.3v3.1A12 12 0 0 0 12 24z" />
      <path fill="#FBBC05" d="M5.3 14.3a7.2 7.2 0 0 1 0-4.6V6.6h-4a12 12 0 0 0 0 10.8l4-3.1z" />
      <path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.3 6.6l4 3.1c.9-2.8 3.6-4.9 6.7-4.9z" />
    </svg>
  );
}
