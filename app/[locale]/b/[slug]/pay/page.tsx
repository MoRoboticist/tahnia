import { notFound, redirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { hasLocale } from "next-intl";
import { ArrowLeft } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { SiteHeader } from "@/components/site/site-header";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { PotCard } from "@/components/gift-pot/pot-card";
import { ChipInForm } from "@/components/gift-pot/chip-in-form";
import { isolate } from "@/lib/bidi";
import { potIsOpen } from "@/lib/gift-pot/rules";
import { discardPendingContribution, getPotSummary } from "@/lib/gift-pot/service";
import { getPublicBoardBySlug } from "@/lib/posts/service";
import { chipInAction } from "./actions";

/** Screen 10 — Chip in: amount (suggested preset), fee shown, pay. */
export default async function ChipInPage({ params, searchParams }: PageProps<"/[locale]/b/[slug]/pay">) {
  const { locale, slug } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const board = await getPublicBoardBySlug(slug);
  if (!board || !board.giftPotEnabled) notFound();
  if (!potIsOpen(board)) redirect(`/${locale}/b/${slug}`);

  const query = await searchParams;
  const cancelled = typeof query.cancelled === "string" ? query.cancelled : null;
  if (cancelled) await discardPendingContribution(board, cancelled);
  const pot = await getPotSummary(board);
  const t = await getTranslations("chipIn");

  return (
    <>
      <SiteHeader />
      <main id="main" className="mx-auto flex w-full max-w-xl flex-col gap-4 px-4 pb-16 pt-2">
        <div>
          <Button asChild variant="ghost" size="sm">
            <Link href={`/b/${slug}`}>
              <ArrowLeft aria-hidden className="size-4 rtl:rotate-180" />
              {t("back")}
            </Link>
          </Button>
        </div>
        <h1 className="text-2xl font-bold">{t("title", { name: isolate(board.recipientName) })}</h1>
        {cancelled ? (
          <p role="status" className="rounded-card bg-white p-3 text-ink-600">
            {t("cancelled")}
          </p>
        ) : null}
        <PotCard pot={pot} slug={slug} open compact showAction={false} />
        <Card>
          <ChipInForm action={chipInAction.bind(null, slug)} suggestedFils={board.suggestedAmountFils} />
        </Card>
      </main>
    </>
  );
}
