"use client";

import { useLocale, useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { Link, usePathname } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

/** Switches between English and Arabic, keeping the current page. Works without JavaScript. */
export function LanguageSwitch({ className }: { className?: string }) {
  const t = useTranslations("common.languageSwitch");
  const locale = useLocale();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const target = locale === "ar" ? "en" : "ar";
  const query = Object.fromEntries(searchParams.entries());

  return (
    <Link
      href={{ pathname, query }}
      locale={target}
      hrefLang={target}
      lang={target}
      aria-label={t("label")}
      title={t("label")}
      data-testid="language-switch"
      className={cn(
        "inline-flex min-h-11 items-center rounded-full px-4 text-sm font-semibold text-coral-700 hover:bg-ink-900/5",
        className,
      )}
    >
      {t("switchTo")}
    </Link>
  );
}
