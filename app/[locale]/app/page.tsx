import { getTranslations, setRequestLocale } from "next-intl/server";
import { hasLocale } from "next-intl";
import { notFound } from "next/navigation";
import { Plus, PartyPopper } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { AppHeader } from "@/components/site/app-header";
import { StatusBadge } from "@/components/boards/status-badge";
import { requireUser } from "@/lib/auth/session";
import { listBoardsForUser, type BoardListItem } from "@/lib/boards/service";
import { boardGroup } from "@/lib/boards/status";
import { getDesign } from "@/lib/boards/designs";
import { formatDateTime } from "@/lib/format";
import { isolate } from "@/lib/bidi";

/** Screen 3 — My boards: active, upcoming and past boards; "New board". */
export default async function MyBoardsPage({ params }: PageProps<"/[locale]/app">) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const user = await requireUser(locale, `/${locale}/app`);

  const t = await getTranslations("app");
  const tCard = await getTranslations("boardCard");
  const boards = await listBoardsForUser(user.id);
  const name =
    (typeof user.user_metadata?.full_name === "string" && user.user_metadata.full_name) ||
    user.email?.split("@")[0] ||
    "";

  const groups = (["active", "upcoming", "past"] as const)
    .map((g) => ({ key: g, items: boards.filter((b) => boardGroup(b.status) === g) }))
    .filter((g) => g.items.length > 0);

  const cardLine = (b: BoardListItem) => {
    if (b.status === "revealed" && b.revealAt) return tCard("opened", { date: formatDateTime(b.revealAt, locale) });
    if (b.status === "collecting" && b.deadlineAt) return tCard("closes", { date: formatDateTime(b.deadlineAt, locale) });
    if (b.revealAt) return tCard("opens", { date: formatDateTime(b.revealAt, locale) });
    return null;
  };

  return (
    <>
      <AppHeader />
      <main id="main" className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 pb-12 pt-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-ink-600">{t("greeting", { name })}</p>
            <h1 className="text-2xl font-bold">{t("title")}</h1>
          </div>
          <Button asChild>
            <Link href="/app/new">
              <Plus aria-hidden className="size-5" />
              {t("newBoard")}
            </Link>
          </Button>
        </div>

        {groups.length === 0 ? (
          <EmptyState
            icon={<PartyPopper aria-hidden className="size-10" />}
            title={t("empty.title")}
            description={t("empty.body")}
            action={
              <Button asChild>
                <Link href="/app/new">{t("newBoard")}</Link>
              </Button>
            }
          />
        ) : (
          groups.map((g) => (
            <section key={g.key} aria-labelledby={`group-${g.key}`} className="flex flex-col gap-3">
              <h2 id={`group-${g.key}`} className="text-lg font-semibold">
                {t(`groups.${g.key}`)}
              </h2>
              <ul className="grid gap-3 sm:grid-cols-2">
                {g.items.map((b) => (
                  <li key={b.id}>
                    <Link href={`/app/b/${b.id}`} className="block rounded-card" data-testid="board-card">
                      <Card className="flex gap-4 p-4 hover:border-coral-700">
                        <span aria-hidden className="w-3 shrink-0 rounded-full" style={getDesign(b.designId).style} />
                        <span className="flex min-w-0 flex-1 flex-col gap-1">
                          <span className="flex flex-wrap items-center gap-2">
                            <StatusBadge status={b.status} />
                            {b.role === "co" ? <span className="text-sm text-ink-600">{tCard("coOrganiser")}</span> : null}
                          </span>
                          <span dir="auto" className="truncate text-start text-lg font-semibold">
                            {b.title}
                          </span>
                          <span className="text-sm text-ink-600">{tCard("for", { name: isolate(b.recipientName) })}</span>
                          <span className="text-sm text-ink-600">
                            {tCard("posts", { count: b.postCount })}
                            {cardLine(b) ? ` · ${cardLine(b)}` : null}
                          </span>
                        </span>
                      </Card>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))
        )}
      </main>
    </>
  );
}
