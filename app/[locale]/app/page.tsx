import { getTranslations, setRequestLocale } from "next-intl/server";
import { hasLocale } from "next-intl";
import { Plus, PartyPopper } from "lucide-react";
import { redirect } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { SiteHeader } from "@/components/site/site-header";
import { getCurrentUser } from "@/lib/supabase/server";
import { signOut } from "./actions";

/** Screen 3 — My boards. Requires sign-in. Board lists arrive in M1. */
export default async function MyBoardsPage({ params }: PageProps<"/[locale]/app">) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return null;
  setRequestLocale(locale);

  const user = await getCurrentUser();
  if (!user) {
    redirect({ href: { pathname: "/signin", query: { next: `/${locale}/app` } }, locale });
    return null;
  }

  const t = await getTranslations("app");
  const tNav = await getTranslations("nav");
  const tCommon = await getTranslations("common");
  const name =
    (typeof user.user_metadata?.full_name === "string" && user.user_metadata.full_name) ||
    user.email?.split("@")[0] ||
    "";

  return (
    <>
      <SiteHeader>
        <form action={signOut}>
          <input type="hidden" name="locale" value={locale} />
          <Button type="submit" variant="ghost" size="sm">
            {tNav("signOut")}
          </Button>
        </form>
      </SiteHeader>
      <main id="main" className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 pb-12 pt-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-ink-600">{t("greeting", { name })}</p>
            <h1 className="text-2xl font-bold">{t("title")}</h1>
          </div>
          <Button disabled title={tCommon("comingSoon")}>
            <Plus aria-hidden className="size-5" />
            {t("newBoard")}
          </Button>
        </div>
        <EmptyState
          icon={<PartyPopper aria-hidden className="size-10" />}
          title={t("empty.title")}
          description={t("empty.body")}
        />
      </main>
    </>
  );
}
