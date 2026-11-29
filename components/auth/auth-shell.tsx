import { getTranslations } from "next-intl/server";
import { CheckCircle2, PenLine } from "lucide-react";
import { Card } from "@/components/ui/card";
import { SiteHeader } from "@/components/site/site-header";

/** Shared layout for sign-in, create account and password pages: form on one side, brand panel on wide screens. */
export async function AuthShell({
  title,
  subtitle,
  children,
  showContributorNote = true,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  showContributorNote?: boolean;
}) {
  const t = await getTranslations("signin");
  const points = ["one", "two", "three"] as const;
  return (
    <>
      <SiteHeader />
      <main id="main" className="mx-auto grid w-full max-w-5xl gap-8 px-4 pb-12 pt-4 lg:grid-cols-2 lg:items-start lg:pt-10">
        <section className="flex flex-col gap-6">
          <div className="flex flex-col gap-2">
            <h1 className="text-2xl font-bold sm:text-3xl">{title}</h1>
            {subtitle ? <p className="text-lg text-ink-600">{subtitle}</p> : null}
          </div>
          <Card className="p-5 sm:p-6">{children}</Card>
          {showContributorNote ? (
            <p className="flex items-start gap-2 rounded-card bg-white/70 p-4 text-sm text-ink-600">
              <PenLine aria-hidden className="mt-0.5 size-4 shrink-0 text-coral-700" />
              {t("contributorNote")}
            </p>
          ) : null}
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
