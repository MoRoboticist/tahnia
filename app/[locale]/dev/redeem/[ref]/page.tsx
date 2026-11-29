import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { hasLocale } from "next-intl";
import { FlaskConical } from "lucide-react";
import { routing } from "@/i18n/routing";
import { formatAed } from "@/lib/money";
import { giftByProviderRef } from "@/lib/gift-pot/gifts";

export const metadata: Metadata = { robots: { index: false, follow: false }, referrer: "no-referrer" };

/** The mock gift provider's redeem page (brief → MockGiftProvider). Not a real gift card. */
export default async function MockRedeemPage({ params }: PageProps<"/[locale]/dev/redeem/[ref]">) {
  const { locale, ref } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  if ((process.env.GIFT_PROVIDER || "mock") !== "mock") notFound();
  setRequestLocale(locale);
  const gift = await giftByProviderRef(ref);
  if (!gift) notFound();
  const t = await getTranslations("mockRedeem");
  return (
    <main id="main" className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center gap-4 px-4 py-10">
      <p className="flex items-center gap-2 rounded-input bg-saffron-400/30 px-3 py-2 text-sm font-semibold">
        <FlaskConical aria-hidden className="size-4" />
        {t("banner")}
      </p>
      <div className="flex flex-col gap-2 rounded-tile bg-coral-700 p-6 text-white">
        <p className="opacity-90">{gift.title}</p>
        <p className="text-3xl font-bold">{formatAed(gift.amountFils, locale)}</p>
        <p dir="ltr" className="mt-4 font-mono text-lg tracking-widest">{ref.slice(-12).toUpperCase().replace(/(.{4})/g, "$1 ").trim()}</p>
      </div>
      <p className="text-ink-600">{t("body")}</p>
    </main>
  );
}
