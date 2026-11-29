import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { hasLocale } from "next-intl";
import { Clock } from "lucide-react";
import { routing } from "@/i18n/routing";
import { SiteHeader } from "@/components/site/site-header";
import { RevealView } from "@/components/reveal/reveal-view";
import { getDesign } from "@/lib/boards/designs";
import { isolate } from "@/lib/bidi";
import { formatDate, formatDateTime, formatHijri } from "@/lib/format";
import { getBoardByRecipientToken, listPostsForReveal } from "@/lib/posts/service";
import { cookies } from "next/headers";
import { GiftReveal } from "@/components/reveal/gift-reveal";
import { giftForViewer } from "@/lib/gift-pot/gifts";
import { formatAed } from "@/lib/money";
import { giftCodeAction } from "./actions";
import { GIFT_VIEWER_COOKIE } from "@/lib/gift-pot/viewer-cookie";

export const metadata: Metadata = { robots: { index: false, follow: false }, referrer: "no-referrer" };

/** Screen 11 — Reveal: "Come back on…" before the reveal time; then the opening, wall and slideshow. */
export default async function RevealPage({ params }: PageProps<"/[locale]/r/[token]">) {
  const { locale, token } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const board = await getBoardByRecipientToken(token);
  if (!board) notFound();
  const t = await getTranslations("reveal");

  if (board.status !== "revealed") {
    // Nothing about the board's content is shown before the reveal (brief → US-08).
    return (
      <>
        <SiteHeader />
        <main id="main" className="mx-auto flex w-full max-w-md flex-col items-center gap-3 px-4 py-16 text-center" data-testid="come-back">
          <Clock aria-hidden className="size-12 text-coral-500" />
          <h1 className="text-2xl font-bold">{t("comeBackTitle")}</h1>
          {board.revealAt ? (
            <>
              <p className="text-lg">{t("comeBackBody", { date: formatDateTime(board.revealAt, locale) })}</p>
              <p className="text-ink-600">
                {formatDate(board.revealAt, locale)} · {formatHijri(board.revealAt, locale)}
              </p>
            </>
          ) : null}
        </main>
      </>
    );
  }

  const posts = await listPostsForReveal(board);
  const contributors = new Set(posts.map((p) => p.authorName.trim().toLowerCase())).size;
  const gift = board.giftPotEnabled ? await giftForViewer(board, (await cookies()).get(GIFT_VIEWER_COOKIE)?.value ?? null) : { state: "none" as const };
  const giftSection =
    gift.state === "none" ? null : gift.state === "unlocked" ? (
      <GiftReveal state="unlocked" title={gift.title} amount={formatAed(gift.amountFils, locale)} redeemHref={gift.redeemPath ? `/${locale}${gift.redeemPath}` : null} />
    ) : gift.state === "locked" ? (
      <GiftReveal state="locked" hasEmail={gift.hasEmail} action={giftCodeAction.bind(null, token, locale)} />
    ) : (
      <GiftReveal state="onItsWay" />
    );

  return (
    <div className="min-h-dvh" style={getDesign(board.designId).style}>
      <div className="bg-cream-50/80">
        <SiteHeader />
      </div>
      <main id="main" className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 pb-16 pt-4">
        <RevealView
          posts={posts}
          gift={giftSection}
          intro={
            <div className="flex flex-col gap-2 rounded-tile bg-white/80 px-6 py-4">
              <p className="text-ink-600">{t("openTitle", { name: isolate(board.recipientName) })}</p>
              <h1 dir="auto" className="text-2xl font-bold">
                {board.title}
              </h1>
              <p className="text-ink-600">{t("from", { count: contributors })}</p>
            </div>
          }
        />
      </main>
    </div>
  );
}
