import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { hasLocale } from "next-intl";
import { ArrowLeft } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { AppHeader } from "@/components/site/app-header";
import { BoardForm } from "@/components/boards/board-form";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";
import { ConfirmSubmit } from "@/components/ui/confirm-submit";
import { requireUser } from "@/lib/auth/session";
import { dateToUaeLocal } from "@/lib/boards/schedule";
import { BoardAccessError, getBoardForOrganiser, hasPayments, listOrganisers } from "@/lib/boards/service";
import { isEditable } from "@/lib/boards/status";
import type { Occasion } from "@/lib/boards/designs";
import {
  addCoOrganiserAction,
  deleteBoardAction,
  removeCoOrganiserAction,
  updateBoardAction,
} from "../../actions";
import { AddCoOrganiserForm } from "./co-organisers";

/** Screen 6 — Board settings: details, design, schedule, surprise mode, co-organisers, delete. */
export default async function BoardSettingsPage({
  params,
}: PageProps<"/[locale]/app/b/[id]/settings">) {
  const { locale, id } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const user = await requireUser(locale, `/${locale}/app/b/${id}/settings`);

  let loaded;
  try {
    loaded = await getBoardForOrganiser(id, user.id);
  } catch (e) {
    if (e instanceof BoardAccessError) notFound();
    throw e;
  }
  const { board, role } = loaded;
  const organisers = await listOrganisers(id, user.id);
  const t = await getTranslations("settings");
  const tForm = await getTranslations("boardForm");

  return (
    <>
      <AppHeader />
      <main id="main" className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 pb-12 pt-4">
        <div>
          <Button asChild variant="ghost" size="sm">
            <Link href={`/app/b/${board.id}`}>
              <ArrowLeft aria-hidden className="size-4 rtl:rotate-180" />
              {board.title}
            </Link>
          </Button>
        </div>
        <h1 className="text-2xl font-bold">{t("title")}</h1>

        {isEditable(board.status) ? (
          <BoardForm
            action={updateBoardAction.bind(null, locale, board.id)}
            potLocked={await hasPayments(board.id)}
            submitLabel={tForm("saveChanges")}
            defaults={{
              occasion: board.occasion as Occasion,
              recipientName: board.recipientName,
              recipientEmail: board.recipientEmail ?? "",
              title: board.title,
              designId: board.designId,
              locale: board.locale,
              deadline: board.deadlineAt ? dateToUaeLocal(board.deadlineAt) : "",
              reveal: board.revealAt ? dateToUaeLocal(board.revealAt) : "",
              surpriseMode: board.surpriseMode,
              giftPotEnabled: board.giftPotEnabled,
              suggestedAed: board.suggestedAmountFils ? String(board.suggestedAmountFils / 100) : "50",
              targetAed: board.targetAmountFils ? String(board.targetAmountFils / 100) : "",
            }}
          />
        ) : (
          <p className="text-ink-600">{t("lockedBody")}</p>
        )}

        <Card className="flex flex-col gap-4">
          <CardTitle>{t("organisersTitle")}</CardTitle>
          <ul className="flex flex-col divide-y">
            {organisers.map((o) => (
              <li key={o.userId} className="flex items-center justify-between gap-3 py-2">
                <span className="flex min-w-0 flex-col">
                  <span dir="auto" className="truncate text-start font-semibold">
                    {o.name || o.email}
                  </span>
                  <span className="text-sm text-ink-600">
                    {o.role === "owner" ? t("owner") : t("co")}
                  </span>
                </span>
                {role === "owner" && o.role === "co" ? (
                  <form action={removeCoOrganiserAction}>
                    <input type="hidden" name="boardId" value={board.id} />
                    <input type="hidden" name="userId" value={o.userId} />
                    <input type="hidden" name="locale_ui" value={locale} />
                    <Button type="submit" variant="ghost" size="sm">
                      {t("remove")}
                    </Button>
                  </form>
                ) : null}
              </li>
            ))}
          </ul>
          {role === "owner" ? (
            <AddCoOrganiserForm action={addCoOrganiserAction.bind(null, locale, board.id)} />
          ) : null}
        </Card>

        {role === "owner" ? (
          <Card className="flex flex-col gap-3 border-danger-600/40">
            <CardTitle>{t("dangerTitle")}</CardTitle>
            <CardDescription>{t("dangerBody")}</CardDescription>
            <form action={deleteBoardAction}>
              <input type="hidden" name="boardId" value={board.id} />
              <input type="hidden" name="locale_ui" value={locale} />
              <ConfirmSubmit
                variant="secondary"
                className="border-danger-600 text-danger-600"
                confirmMessage={t("deleteConfirm")}
              >
                {t("delete")}
              </ConfirmSubmit>
            </form>
          </Card>
        ) : null}
      </main>
    </>
  );
}
