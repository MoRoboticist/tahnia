import { getTranslations, setRequestLocale } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import { hasLocale } from "next-intl";
import { routing } from "@/i18n/routing";
import { Card } from "@/components/ui/card";
import { SiteHeader } from "@/components/site/site-header";
import { getCurrentUser } from "@/lib/supabase/server";
import { safeNextPath } from "@/lib/auth/redirect";
import { SignInForm } from "./signin-form";
import { passwordSignInEnabled } from "@/lib/auth/password-signin";

export default async function SignInPage({ params, searchParams }: PageProps<"/[locale]/signin">) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return null;
  setRequestLocale(locale);
  const query = await searchParams;
  const next = typeof query.next === "string" ? safeNextPath(query.next, locale) : undefined;
  const error = typeof query.error === "string" ? query.error : undefined;

  if (await getCurrentUser()) {
    redirect({ href: next ? next.replace(/^\/(en|ar)/, "") || "/app" : "/app", locale });
  }

  const t = await getTranslations("signin");
  return (
    <>
      <SiteHeader />
      <main id="main" className="mx-auto flex w-full max-w-md flex-col gap-6 px-4 pb-12 pt-6">
        <div className="flex flex-col gap-2">
          <h1 className="text-2xl font-bold">{t("title")}</h1>
          <p className="text-ink-600">{t("subtitle")}</p>
        </div>
        <Card>
          <SignInForm next={next} initialError={error} passwordEnabled={passwordSignInEnabled()} />
        </Card>
      </main>
    </>
  );
}
