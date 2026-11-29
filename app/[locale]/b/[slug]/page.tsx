import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { hasLocale } from "next-intl";
import { CheckCircle2, PenLine } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { SiteHeader } from "@/components/site/site-header";
import { BoardHeader } from "@/components/boards/board-header";
import { PostCard } from "@/components/boards/post-card";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { canPost } from "@/lib/boards/status";
import { getDesign } from "@/lib/boards/designs";
import { isolate } from "@/lib/bidi";
import { formatDateTime } from "@/lib/format";
import { readAuthorKey } from "@/lib/posts/author-key";
import { getPublicBoardBySlug, listPostsForContributor } from "@/lib/posts/service";
import { headers } from "next/headers";
import { PotCard } from "@/components/gift-pot/pot-card";
import { potIsOpen } from "@/lib/gift-pot/rules";
import { getPotSummary, recordCountry } from "@/lib/gift-pot/service";

type Props = PageProps<"/[locale]/b/[slug]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, slug } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  const board = await getPublicBoardBySlug(slug);
  if (!board) return { robots: { index: false } };
  const t = await getTranslations({ locale, namespace: "board" });
  const description = board.deadlineAt
    ? t("ogDescription", { name: board.recipientName, date: formatDateTime(board.deadlineAt, locale) })
    : undefined;
  // WhatsApp and other apps show this preview (brief → US-02). The image comes from opengraph-image.tsx.
  return {
    title: board.title,
    description,
    robots: { index: false, follow: false },
    openGraph: { title: board.title, description, type: "website", siteName: "Tahnia · تهنئة" },
  };
}

/** Screen 8 — Contribute: board preview, "Add your message", deadline. No account needed. */
export default async function BoardPage({ params, searchParams }: Props) {
  const { locale, slug } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const board = await getPublicBoardBySlug(slug);
  if (!board) notFound();

  const t = await getTranslations("board");
  const tComposer = await getTranslations("composer");
  const query = await searchParams;
  const posted = query.posted;
  const authorKey = await readAuthorKey();
  const posts = board.status === "revealed" ? [] : await listPostsForContributor(board, authorKey);
  const open = canPost(board);
  const name = isolate(board.recipientName);
  // Vercel tells us the visitor's country; kept (codes only) for the payout check.
  await recordCountry(board, (await headers()).get("x-vercel-ip-country"));
  const pot = board.giftPotEnabled && board.status !== "revealed" ? await getPotSummary(board) : null;

  return (
    <div className="min-h-dvh" style={getDesign(board.designId).style}>
      <div className="bg-cream-50/80">
        <SiteHeader />
      </div>
      <main id="main" className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 pb-16 pt-4">
        <BoardHeader title={board.title} designId={board.designId} subtitle={t("for", { name })}>
          {board.status === "collecting" && board.deadlineAt ? (
            <p className="font-semibold text-ink-900">{t("countdown", { date: formatDateTime(board.deadlineAt, locale) })}</p>
          ) : null}
          {board.status !== "collecting" && open && board.revealAt ? (
            <p className="font-semibold text-ink-900">{t("lateOpen", { date: formatDateTime(board.revealAt, locale) })}</p>
          ) : null}
          {open ? (
            <div className="mt-2">
              <Button asChild>
                <Link href={`/b/${slug}/post`} data-testid="add-message">
                  <PenLine aria-hidden className="size-5" />
                  {t("addMessage")}
                </Link>
              </Button>
            </div>
          ) : null}
        </BoardHeader>

        {pot ? <PotCard pot={pot} slug={slug} open={potIsOpen(board)} /> : null}

        {posted ? (
          <div role="status" className="flex items-center gap-3 rounded-card bg-white p-4">
            <CheckCircle2 aria-hidden className="size-6 shrink-0 text-teal-600" />
            <div>
              <p className="font-semibold">{tComposer("thanksTitle")}</p>
              <p className="text-ink-600">{posted === "held" ? tComposer("thanksHeld") : tComposer("thanksBody")}</p>
            </div>
          </div>
        ) : null}

        {board.status === "revealed" ? (
          <p className="rounded-card bg-white p-4 text-ink-900">{t("revealed", { name })}</p>
        ) : !open ? (
          <p className="rounded-card bg-white p-4 text-ink-900">{t("closedToMessages")}</p>
        ) : null}

        {board.status !== "revealed" ? (
          <section aria-labelledby="messages" className="flex flex-col gap-4">
            <h2 id="messages" className="sr-only">
              {t("messagesTitle")}
            </h2>
            {board.surpriseMode ? <p className="rounded-card bg-white/80 p-3 text-sm text-ink-600">{t("surprise")}</p> : null}
            {posts.length === 0 ? (
              <EmptyState title={t("empty")} />
            ) : (
              <div className="columns-1 gap-4 sm:columns-2 [&>*]:mb-4 [&>*]:break-inside-avoid">
                {posts.map((p) => (
                  <PostCard
                    key={p.id}
                    post={p}
                    actions={
                      p.mine && open ? (
                        <Button asChild variant="ghost" size="sm">
                          <Link href={`/b/${slug}/post?edit=${p.id}`}>{t("editYours")}</Link>
                        </Button>
                      ) : null
                    }
                  />
                ))}
              </div>
            )}
          </section>
        ) : null}
      </main>
    </div>
  );
}
