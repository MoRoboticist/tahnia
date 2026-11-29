import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { hasLocale } from "next-intl";
import { FlaskConical } from "lucide-react";
import { routing } from "@/i18n/routing";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { formatAed } from "@/lib/money";
import { getContributionByProviderRef } from "@/lib/gift-pot/service";
import { mockCheckoutAction } from "./actions";

export const metadata: Metadata = { robots: { index: false, follow: false } };

/**
 * The mock payment provider's hosted checkout (brief → MockPaymentProvider).
 * Stands in for the real provider's page: no card details are ever asked for here.
 */
export default async function MockCheckoutPage({ params, searchParams }: PageProps<"/[locale]/dev/checkout/[ref]">) {
  const { locale, ref } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  if ((process.env.PAYMENT_PROVIDER || "mock") !== "mock") notFound();
  setRequestLocale(locale);
  const contribution = await getContributionByProviderRef(ref);
  if (!contribution) notFound();
  const query = await searchParams;
  const success = typeof query.success === "string" ? query.success : "/";
  const cancel = typeof query.cancel === "string" ? query.cancel : "/";
  const t = await getTranslations("mockCheckout");

  const button = (outcome: "pay" | "fail" | "cancel", label: string, variant: "primary" | "secondary" | "ghost") => (
    <form action={mockCheckoutAction}>
      <input type="hidden" name="ref" value={ref} />
      <input type="hidden" name="outcome" value={outcome} />
      <input type="hidden" name="success" value={success} />
      <input type="hidden" name="cancel" value={cancel} />
      <Button type="submit" variant={variant} className="w-full" data-testid={`mock-${outcome}`}>
        {label}
      </Button>
    </form>
  );

  return (
    <main id="main" className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center gap-4 px-4 py-10">
      <p className="flex items-center gap-2 rounded-input bg-saffron-400/30 px-3 py-2 text-sm font-semibold">
        <FlaskConical aria-hidden className="size-4" />
        {t("banner")}
      </p>
      <Card className="flex flex-col gap-4">
        <h1 className="text-xl font-bold">{t("title")}</h1>
        <p dir="auto" className="text-ink-600">{contribution.boardTitle}</p>
        <dl className="grid grid-cols-2 gap-2">
          <dt className="text-ink-600">{t("amount")}</dt>
          <dd className="text-end font-semibold">{formatAed(contribution.amountFils, locale)}</dd>
          <dt className="text-ink-600">{t("fee")}</dt>
          <dd className="text-end font-semibold">{formatAed(contribution.feeFils, locale)}</dd>
          <dt className="font-semibold">{t("total")}</dt>
          <dd className="text-end text-lg font-bold">{formatAed(contribution.amountFils + contribution.feeFils, locale)}</dd>
        </dl>
        {contribution.status === "pending" ? (
          <div className="flex flex-col gap-2">
            {button("pay", t("pay"), "primary")}
            {button("fail", t("fail"), "secondary")}
            {button("cancel", t("cancel"), "ghost")}
          </div>
        ) : (
          <p>{t("alreadyDone")}</p>
        )}
      </Card>
    </main>
  );
}
