import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { hasLocale } from "next-intl";
import { ArrowLeft, ExternalLink, Image as ImageIcon, MessageCircle, Settings } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { AppHeader } from "@/components/site/app-header";
import { BoardHeader } from "@/components/boards/board-header";
import { StatusBadge } from "@/components/boards/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";
import { CopyButton } from "@/components/ui/copy-button";
import { ConfirmSubmit, SubmitButton } from "@/components/ui/confirm-submit";
import { Badge } from "@/components/ui/badge";
import { requireUser } from "@/lib/auth/session";
import { BoardAccessError, getBoardForOrganiser, listPostsForOrganiser } from "@/lib/boards/service";
import { canMove } from "@/lib/boards/status";
import { originFromHeaders } from "@/lib/env";
import { formatDateTime, formatHijri } from "@/lib/format";
import { isolate } from "@/lib/bidi";
import { cancelBoardAction, closeBoardAction, publishBoardAction } from "../actions";
import { getPotSummary, listContributionsForOrganiser } from "@/lib/gift-pot/service";
import { getGiftOrder } from "@/lib/gift-pot/gifts";
import { formatAed } from "@/lib/money";
import { Gift, CheckCircle2 } from "lucide-react";

/** Screen 5 — Board manage: preview/publish, share link, who posted, close, reveal link. */
export default async function ManageBoardPage({ params, searchParams }: PageProps<"/[locale]/app/b/[id]">) {
  const { locale, id } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const user = await requireUser(locale, `/${locale}/app/b/${id}`);
  const query = await searchParams;

  let loaded;
  try {
    loaded = await getBoardForOrganiser(id, user.id);
  } catch (e) {
    if (e instanceof BoardAccessError) notFound();
    throw e;
  }
  const { board } = loaded;
  const posts = await listPostsForOrganiser(id, user.id);
  const pot = board.giftPotEnabled ? await getPotSummary(board) : null;
  const payers = board.giftPotEnabled ? await listContributionsForOrganiser(id, user.id) : [];
  const giftOrder = board.giftPotEnabled ? await getGiftOrder(board.id) : null;
  const tPot = await getTranslations("managePot");

  const t = await getTranslations("manage");
  const tForm = await getTranslations("boardForm");
  const tCard = await getTranslations("boardCard");
  const origin = originFromHeaders(await headers());
  const boardUrl = `${origin}/${board.locale}/b/${board.slug}`;
  const recipientUrl = board.recipientToken ? `${origin}/${board.locale}/r/${board.recipientToken}` : null;
  const deadline = board.deadlineAt ? formatDateTime(board.deadlineAt, locale) : "—";
  const reveal = board.revealAt ? formatDateTime(board.revealAt, locale) : "—";
  const whatsappText = t("whatsappText", { name: board.recipientName, date: deadline, url: boardUrl });
  const error = typeof query.error === "string" ? query.error : null;
  const isLive = board.status === "collecting" || board.status === "closed" || board.status === "gift_chosen";

  const hidden = (
    <>
      <input type="hidden" name="boardId" value={board.id} />
      <input type="hidden" name="locale_ui" value={locale} />
    </>
  );

  return (
    <>
      <AppHeader />
      <main id="main" className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 pb-12 pt-4">
        <div className="flex items-center justify-between gap-2">
          <Button asChild variant="ghost" size="sm">
            <Link href="/app">
              <ArrowLeft aria-hidden className="size-4 rtl:rotate-180" />
              {t("back")}
            </Link>
          </Button>
          {board.status !== "revealed" && board.status !== "archived" && board.status !== "cancelled" ? (
            <Button asChild variant="ghost" size="sm">
              <Link href={`/app/b/${board.id}/settings`}>
                <Settings aria-hidden className="size-4" />
                {t("settings")}
              </Link>
            </Button>
          ) : null}
        </div>

        <BoardHeader
          title={board.title}
          designId={board.designId}
          subtitle={tCard("for", { name: isolate(board.recipientName) })}
        >
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={board.status} />
            <span className="text-sm text-ink-600">{tCard("posts", { count: posts.length })}</span>
          </div>
        </BoardHeader>

        {error ? (
          <p role="alert" className="rounded-input bg-danger-600/10 px-3 py-2 text-sm text-danger-600">
            {tForm(`errors.${error}` as "errors.generic")}
          </p>
        ) : null}

        {board.status === "draft" ? (
          <Card className="flex flex-col gap-3">
            <CardTitle>{t("draftTitle")}</CardTitle>
            <CardDescription>{t("draftBody")}</CardDescription>
            <form action={publishBoardAction}>
              {hidden}
              <SubmitButton pendingLabel={t("publishing")} data-testid="publish">
                {t("publish")}
              </SubmitButton>
            </form>
          </Card>
        ) : null}

        {isLive ? (
          <Card className="flex flex-col gap-3">
            <CardTitle>{t("shareTitle")}</CardTitle>
            <CardDescription>{t("shareBody")}</CardDescription>
            <p dir="ltr" className="break-all rounded-input bg-cream-50 px-3 py-2 text-sm" data-testid="board-link">
              {boardUrl}
            </p>
            <div className="flex flex-col gap-2 sm:flex-row">
              <CopyButton value={boardUrl} label={t("copy")} copiedLabel={t("copied")} />
              <Button asChild variant="secondary">
                <a href={`https://wa.me/?text=${encodeURIComponent(whatsappText)}`} target="_blank" rel="noopener noreferrer">
                  <MessageCircle aria-hidden className="size-4" />
                  {t("whatsapp")}
                </a>
              </Button>
              <Button asChild variant="ghost">
                <a href={boardUrl} target="_blank" rel="noopener noreferrer">
                  <ExternalLink aria-hidden className="size-4" />
                  {t("openBoard")}
                </a>
              </Button>
            </div>
          </Card>
        ) : null}

        {board.status === "cancelled" ? <p className="text-ink-600">{t("cancelledBody")}</p> : null}

        <Card className="flex flex-col gap-3">
          <CardTitle>{t("schedule")}</CardTitle>
          <dl className="grid gap-3 sm:grid-cols-2">
            <div>
              <dt className="text-sm text-ink-600">{t("closes")}</dt>
              <dd className="font-semibold">{deadline}</dd>
              {board.deadlineAt ? <dd className="text-sm text-ink-600">{formatHijri(board.deadlineAt, locale)}</dd> : null}
            </div>
            <div>
              <dt className="text-sm text-ink-600">{t("reveals")}</dt>
              <dd className="font-semibold">{reveal}</dd>
              {board.revealAt ? <dd className="text-sm text-ink-600">{formatHijri(board.revealAt, locale)}</dd> : null}
            </div>
          </dl>
          {board.surpriseMode ? <Badge tone="highlight">{t("surprise")}</Badge> : null}
        </Card>

        {recipientUrl && board.status !== "draft" && board.status !== "cancelled" ? (
          <Card className="flex flex-col gap-3">
            <CardTitle>{t("recipientTitle")}</CardTitle>
            <CardDescription>
              {t("recipientBody", { name: isolate(board.recipientName) })}{" "}
              {board.status !== "revealed" ? t("recipientBefore") : null}
            </CardDescription>
            <p dir="ltr" className="break-all rounded-input bg-cream-50 px-3 py-2 text-sm" data-testid="recipient-link">
              {recipientUrl}
            </p>
            <div>
              <CopyButton value={recipientUrl} label={t("copy")} copiedLabel={t("copied")} variant="secondary" />
            </div>
          </Card>
        ) : null}

        {pot ? (
          <Card className="flex flex-col gap-3" data-testid="manage-pot">
            <div className="flex items-start justify-between gap-3">
              <div>
                <CardTitle>{tPot("title")}</CardTitle>
                <CardDescription>{tPot("people", { count: pot.contributors })}</CardDescription>
              </div>
              <p className="text-xl font-bold" data-testid="manage-pot-total">
                {formatAed(pot.totalFils, locale)}
              </p>
            </div>
            {payers.length > 0 ? (
              <ul className="flex flex-col divide-y">
                {payers.map((p) => (
                  <li key={p.id} className="flex items-center justify-between gap-3 py-2">
                    <span className="flex items-center gap-2">
                      <CheckCircle2 aria-hidden className={p.paid ? "size-4 text-teal-600" : "size-4 text-ink-600"} />
                      <span dir="auto" className="font-semibold">
                        {p.name}
                      </span>
                    </span>
                    <span className="text-sm text-ink-600">
                      {!p.paid ? tPot("refunded") : p.amountFils !== null ? formatAed(p.amountFils, locale) : tPot("paid")}
                    </span>
                  </li>
                ))}
              </ul>
            ) : null}
            <p className="text-sm text-ink-600">{tPot("privacy")}</p>
            {board.status === "closed" && !giftOrder ? (
              <Button asChild>
                <Link href={`/app/b/${board.id}/gift`} data-testid="open-gift-chooser">
                  <Gift aria-hidden className="size-4" />
                  {tPot("chooseGift")}
                </Link>
              </Button>
            ) : null}
            {giftOrder ? (
              <p className="rounded-input bg-cream-50 p-3 text-sm" data-testid="gift-status">
                {giftOrder.payoutHold ? tPot("giftHeld") : tPot("giftReady", { amount: formatAed(giftOrder.amountFils, locale) })}
              </p>
            ) : null}
          </Card>
        ) : null}

        <Card className="flex flex-col gap-3">
          <CardTitle>{t("postsTitle")}</CardTitle>
          {posts.length === 0 ? (
            <CardDescription>{t("postsEmpty")}</CardDescription>
          ) : (
            <ul className="flex flex-col divide-y" data-testid="posts-list">
              {posts.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-3 py-2">
                  <span className="flex items-center gap-2">
                    <span className="flex size-9 items-center justify-center rounded-full bg-cream-50 text-sm font-semibold text-coral-700" aria-hidden>
                      {p.authorName.trim().charAt(0).toUpperCase()}
                    </span>
                    <span dir="auto" className="font-semibold">
                      {p.authorName}
                    </span>
                    {p.hasMedia ? <ImageIcon aria-label={t("withMedia")} className="size-4 text-ink-600" /> : null}
                    {p.moderationStatus === "pending" ? <Badge>{t("pending")}</Badge> : null}
                  </span>
                  <span className="text-sm text-ink-600">{formatDateTime(p.createdAt, locale)}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        {board.status === "collecting" || canMove(board.status, "cancelled") ? (
          <div className="flex flex-col gap-2 sm:flex-row">
            {board.status === "collecting" ? (
              <form action={closeBoardAction}>
                {hidden}
                <ConfirmSubmit variant="secondary" confirmMessage={t("closeConfirm")} className="w-full">
                  {t("closeNow")}
                </ConfirmSubmit>
              </form>
            ) : null}
            {canMove(board.status, "cancelled") ? (
              <form action={cancelBoardAction}>
                {hidden}
                <ConfirmSubmit variant="ghost" confirmMessage={t("cancelConfirm")} className="w-full text-danger-600">
                  {t("cancel")}
                </ConfirmSubmit>
              </form>
            ) : null}
          </div>
        ) : null}
      </main>
    </>
  );
}
