import { getTranslations, setRequestLocale } from "next-intl/server";
import { hasLocale } from "next-intl";
import { notFound } from "next/navigation";
import { routing } from "@/i18n/routing";
import { AppHeader } from "@/components/site/app-header";
import { BoardForm } from "@/components/boards/board-form";
import { Card } from "@/components/ui/card";
import { requireUser } from "@/lib/auth/session";
import { defaultSchedule } from "@/lib/boards/schedule";
import { createBoardAction } from "../b/actions";

/** Screen 4 — New board (manual form; the one-sentence AI setup arrives in M2). */
export default async function NewBoardPage({ params }: PageProps<"/[locale]/app/new">) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  await requireUser(locale, `/${locale}/app/new`);
  const t = await getTranslations("boardForm");
  const schedule = defaultSchedule();

  return (
    <>
      <AppHeader />
      <main id="main" className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-4 pb-12 pt-6">
        <div className="flex flex-col gap-2">
          <h1 className="text-2xl font-bold">{t("newTitle")}</h1>
          <p className="text-ink-600">{t("newSubtitle")}</p>
        </div>
        <Card>
          <BoardForm
            action={createBoardAction.bind(null, locale)}
            submitLabel={t("save")}
            suggestTitle
            defaults={{
              occasion: "farewell",
              recipientName: "",
              recipientEmail: "",
              title: "",
              designId: "workplace-confetti",
              locale,
              deadline: schedule.deadline,
              reveal: schedule.reveal,
              surpriseMode: false,
            }}
          />
        </Card>
      </main>
    </>
  );
}
