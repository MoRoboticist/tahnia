import { getTranslations, setRequestLocale } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import { hasLocale } from "next-intl";
import { routing } from "@/i18n/routing";
import { CheckCircle2, PenLine } from "lucide-react";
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
  const points = ["one", "two", "three"] as const;
  return (
    <>
      <SiteHeader />
      <main id="main" className="mx-auto grid w-full max-w-5xl gap-8 px-4 pb-12 pt-4 lg:grid-cols-2 lg:items-start lg:pt-10">
        <section className="flex flex-col gap-6">
          <div className="flex flex-col gap-2">
            <h1 className="text-2xl font-bold sm:text-3xl">{t("title")}</h1>
            <p className="text-lg text-ink-600">{t("subtitle")}</p>
          </div>
          <Card className="p-5 sm:p-6">
            <SignInForm next={next} initialError={error} passwordEnabled={passwordSignInEnabled()} />
          </Card>
          <p className="flex items-start gap-2 rounded-card bg-white/70 p-4 text-sm text-ink-600">
            <PenLine aria-hidden className="mt-0.5 size-4 shrink-0 text-coral-700" />
            {t("contributorNote")}
          </p>
        </section>

        {/* Brand panel: what organisers get. Decorative sample messages. */}
        <aside className="hidden flex-col gap-6 rounded-tile bg-coral-700 p-8 text-white lg:flex" aria-label={t("panel.title")}>
          <h2 className="text-xl font-bold">{t("panel.title")}</h2>
          <ul className="flex flex-col gap-3">
            {points.map((key) => (
              <li key={key} className="flex items-start gap-3">
                <CheckCircle2 aria-hidden className="mt-0.5 size-5 shrink-0 text-saffron-400" />
                <span>{t(`panel.${key}`)}</span>
              </li>
            ))}
          </ul>
          <div aria-hidden className="flex flex-col gap-3">
            <div className="rotate-[-2deg] rounded-tile bg-white p-4 text-ink-900 shadow-sm">
              <p dir="auto">{t("panel.sample1")}</p>
              <p className="mt-2 text-sm font-semibold text-coral-700">— Omar</p>
            </div>
            <div className="ms-8 rotate-[2deg] rounded-tile bg-cream-50 p-4 text-ink-900 shadow-sm">
              <p dir="rtl" lang="ar">سنفتقدك كثيراً يا سارة، كل التوفيق في خطوتك القادمة!</p>
              <p className="mt-2 text-sm font-semibold text-coral-700" dir="rtl" lang="ar">— فاطمة</p>
            </div>
          </div>
        </aside>
      </main>
    </>
  );
}
