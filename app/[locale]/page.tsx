import { getTranslations, setRequestLocale } from "next-intl/server";
import type { Locale } from "@/i18n/routing";
import { MessageSquareHeart, Share2, Gift, PartyPopper, Building2 } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";
import { SiteHeader } from "@/components/site/site-header";

export default async function LandingPage({ params }: PageProps<"/[locale]">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const t = await getTranslations("landing");
  const tNav = await getTranslations("nav");

  const steps = [
    { key: "create", icon: MessageSquareHeart },
    { key: "share", icon: Share2 },
    { key: "reveal", icon: PartyPopper },
  ] as const;

  return (
    <>
      <SiteHeader>
        <Button asChild variant="ghost" size="sm">
          <Link href="/signin">{tNav("signIn")}</Link>
        </Button>
      </SiteHeader>

      <main id="main" className="mx-auto flex w-full max-w-5xl flex-col gap-12 px-4 pb-12 pt-6">
        <section className="flex flex-col items-start gap-4" aria-labelledby="hero-title">
          <p className="rounded-full bg-saffron-400/30 px-3 py-1 text-sm font-semibold text-ink-900">
            {t("eyebrow")}
          </p>
          <h1 id="hero-title" className="text-2xl font-bold sm:text-3xl">
            {t("title")}
          </h1>
          <p className="max-w-2xl text-lg text-ink-600">{t("subtitle")}</p>
          <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
            <Button asChild>
              <Link href="/app">{t("createBoard")}</Link>
            </Button>
            <Button asChild variant="secondary">
              <a href="#companies">{t("forCompanies")}</a>
            </Button>
          </div>
        </section>

        <section aria-labelledby="how-title" className="flex flex-col gap-4">
          <h2 id="how-title" className="text-xl font-bold">
            {t("howTitle")}
          </h2>
          <ol className="grid gap-4 sm:grid-cols-3">
            {steps.map(({ key, icon: Icon }, i) => (
              <li key={key}>
                <Card className="flex h-full flex-col gap-2">
                  <div className="flex items-center gap-3">
                    <span className="flex size-11 items-center justify-center rounded-full bg-cream-50 text-coral-700">
                      <Icon aria-hidden className="size-5" />
                    </span>
                    <span className="text-sm font-semibold text-ink-600">{i + 1}</span>
                  </div>
                  <CardTitle>{t(`steps.${key}.title`)}</CardTitle>
                  <CardDescription>{t(`steps.${key}.body`)}</CardDescription>
                </Card>
              </li>
            ))}
          </ol>
        </section>

        <section className="grid gap-4 sm:grid-cols-2">
          <Card className="flex flex-col gap-2">
            <Gift aria-hidden className="size-6 text-coral-500" />
            <CardTitle>{t("giftTitle")}</CardTitle>
            <CardDescription>{t("giftBody")}</CardDescription>
          </Card>
          <Card className="flex flex-col gap-2">
            <PartyPopper aria-hidden className="size-6 text-saffron-400" />
            <CardTitle>{t("occasionsTitle")}</CardTitle>
            <CardDescription>{t("occasions")}</CardDescription>
          </Card>
        </section>

        <section
          id="companies"
          aria-labelledby="companies-title"
          className="flex scroll-mt-4 flex-col items-start gap-3 rounded-card bg-white p-6"
        >
          <Building2 aria-hidden className="size-6 text-coral-700" />
          <h2 id="companies-title" className="text-xl font-bold">
            {t("companiesTitle")}
          </h2>
          <p className="max-w-2xl text-ink-600">{t("companiesBody")}</p>
          <Button asChild variant="secondary">
            <Link href="/signin">{t("companiesCta")}</Link>
          </Button>
        </section>
      </main>

      <footer className="mx-auto w-full max-w-5xl px-4 py-6 text-sm text-ink-600">
        {t("footer")}
      </footer>
    </>
  );
}
