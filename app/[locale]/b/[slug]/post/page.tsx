import { notFound, redirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { hasLocale } from "next-intl";
import { ArrowLeft } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { SiteHeader } from "@/components/site/site-header";
import { Composer } from "@/components/boards/composer";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { canPost } from "@/lib/boards/status";
import { isolate } from "@/lib/bidi";
import { readAuthorKey } from "@/lib/posts/author-key";
import { getOwnPost, getPublicBoardBySlug, signMedia } from "@/lib/posts/service";

/** Screen 9 — Message composer: text, photo, video, voice; language picker. ("Help me write" arrives in M2.) */
export default async function ComposerPage({ params, searchParams }: PageProps<"/[locale]/b/[slug]/post">) {
  const { locale, slug } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const board = await getPublicBoardBySlug(slug);
  if (!board) notFound();
  if (!canPost(board)) redirect(`/${locale}/b/${slug}`);

  const query = await searchParams;
  const editId = typeof query.edit === "string" ? query.edit : null;
  const post = editId ? await getOwnPost(board, editId, await readAuthorKey()) : null;
  if (editId && !post) redirect(`/${locale}/b/${slug}`);

  const t = await getTranslations("composer");
  return (
    <>
      <SiteHeader />
      <main id="main" className="mx-auto flex w-full max-w-2xl flex-col gap-4 px-4 pb-16 pt-2">
        <div>
          <Button asChild variant="ghost" size="sm">
            <Link href={`/b/${slug}`}>
              <ArrowLeft aria-hidden className="size-4 rtl:rotate-180" />
              {t("back")}
            </Link>
          </Button>
        </div>
        <h1 className="text-2xl font-bold">{post ? t("editTitle") : t("title", { name: isolate(board.recipientName) })}</h1>
        <Card>
          <Composer
            slug={slug}
            locale={locale}
            existing={
              post
                ? {
                    id: post.id,
                    authorName: post.authorName,
                    authorEmail: post.authorEmail ?? "",
                    body: post.body,
                    language: post.language === "ar" ? "ar" : "en",
                    media: await signMedia(post.media),
                  }
                : undefined
            }
          />
        </Card>
      </main>
    </>
  );
}
