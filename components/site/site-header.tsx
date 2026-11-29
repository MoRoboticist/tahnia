import { Suspense } from "react";
import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { Logo } from "@/components/logo";
import { LanguageSwitch } from "./language-switch";

export async function SiteHeader({ children }: { children?: React.ReactNode }) {
  const locale = (await getLocale()) as Locale;
  const t = await getTranslations("common");
  return (
    <header className="mx-auto flex w-full max-w-5xl items-center justify-between gap-2 px-4 py-3">
      <Link href="/" className="rounded-full" aria-label={t("logoLabel")}>
        <Logo locale={locale} label={t("logoLabel")} />
      </Link>
      <nav className="flex items-center gap-1">
        <Suspense fallback={null}>
          <LanguageSwitch />
        </Suspense>
        {children}
      </nav>
    </header>
  );
}
