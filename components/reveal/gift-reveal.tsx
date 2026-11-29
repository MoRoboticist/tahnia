"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { Gift, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { GiftCodeState } from "@/app/[locale]/r/[token]/actions";

type Props =
  | { state: "onItsWay" }
  | { state: "locked"; hasEmail: boolean; action: (s: GiftCodeState, f: FormData) => Promise<GiftCodeState> }
  | { state: "unlocked"; title: string; amount: string; redeemHref: string | null };

/** The recipient's gift (US-08): details shown only after confirming their email with a code. */
export function GiftReveal(props: Props) {
  const t = useTranslations("giftReveal");
  return (
    <section aria-labelledby="gift-title" className="flex flex-col gap-3 rounded-tile bg-white p-5 shadow-sm" data-testid="gift-reveal">
      <h2 id="gift-title" className="flex items-center gap-2 text-xl font-bold">
        <Gift aria-hidden className="size-6 text-coral-500" />
        {t("title")}
      </h2>
      {props.state === "onItsWay" ? <p className="text-ink-600">{t("onItsWay")}</p> : null}
      {props.state === "locked" ? <LockedGift hasEmail={props.hasEmail} action={props.action} /> : null}
      {props.state === "unlocked" ? (
        <div className="flex flex-col gap-3" data-testid="gift-unlocked">
          <div className="rounded-card bg-coral-700 p-5 text-white">
            <p className="text-sm opacity-90">{props.title}</p>
            <p className="text-3xl font-bold">{props.amount}</p>
          </div>
          {props.redeemHref ? (
            <Button asChild>
              <a href={props.redeemHref} target="_blank" rel="noopener noreferrer">
                {t("redeem")}
              </a>
            </Button>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}

function LockedGift({ hasEmail, action }: { hasEmail: boolean; action: (s: GiftCodeState, f: FormData) => Promise<GiftCodeState> }) {
  const t = useTranslations("giftReveal");
  const [state, formAction, pending] = useActionState(action, { status: "idle" });
  if (!hasEmail || state.status === "noEmail") return <p className="text-ink-600">{t("noEmail")}</p>;
  const codeSent = state.status === "sent" || state.status === "error";
  return (
    <div className="flex flex-col gap-3">
      <p className="flex items-center gap-2 text-ink-600">
        <Lock aria-hidden className="size-4" />
        {t("locked")}
      </p>
      {!codeSent ? (
        <form action={formAction}>
          <input type="hidden" name="step" value="send" />
          <Button type="submit" disabled={pending} data-testid="send-gift-code">
            {t("sendCode")}
          </Button>
        </form>
      ) : (
        <form action={formAction} className="flex flex-col gap-2" noValidate>
          <input type="hidden" name="step" value="verify" />
          <p className="text-sm text-ink-600" role="status">
            {t("codeSent")}
          </p>
          {state.status === "error" ? (
            <p role="alert" className="text-sm text-danger-600">
              {t(`errors.${state.error}`)}
            </p>
          ) : null}
          <Label htmlFor="gift-code">{t("codeLabel")}</Label>
          <Input id="gift-code" name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]*" maxLength={6} dir="ltr" className="text-center text-xl tracking-widest" />
          <Button type="submit" disabled={pending} data-testid="verify-gift-code">
            {t("verify")}
          </Button>
        </form>
      )}
    </div>
  );
}
