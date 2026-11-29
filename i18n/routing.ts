import { defineRouting } from "next-intl/routing";

export const locales = ["en", "ar"] as const;
export type Locale = (typeof locales)[number];

export const routing = defineRouting({
  locales,
  defaultLocale: "en",
  // Every route lives under /en/... or /ar/... (docs/brief.md → Screens and routes).
  localePrefix: "always",
});

/** Text direction for a locale. Arabic is right-to-left. */
export function dirFor(locale: Locale): "rtl" | "ltr" {
  return locale === "ar" ? "rtl" : "ltr";
}
