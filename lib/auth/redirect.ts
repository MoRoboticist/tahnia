import { routing, type Locale } from "@/i18n/routing";

/**
 * Only allow redirects to paths on this site (prevents open redirects).
 * Falls back to the locale's "My boards" page.
 */
export function safeNextPath(next: string | null | undefined, locale: Locale = routing.defaultLocale) {
  const fallback = `/${locale}/app`;
  if (!next) return fallback;
  if (!next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return fallback;
  return next;
}
