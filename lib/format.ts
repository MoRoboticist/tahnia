/**
 * Date formatting: UAE time, Latin digits by default, Hijri shown alongside
 * (docs/brief.md → Arabic and right-to-left).
 */
type Locale = "en" | "ar";

const TIME_ZONE = "Asia/Dubai";
const tag = (locale: Locale) => (locale === "ar" ? "ar-AE-u-nu-latn" : "en-GB");

export function formatDateTime(date: Date, locale: Locale): string {
  return new Intl.DateTimeFormat(tag(locale), {
    timeZone: TIME_ZONE,
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

export function formatDate(date: Date, locale: Locale): string {
  return new Intl.DateTimeFormat(tag(locale), {
    timeZone: TIME_ZONE,
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date);
}

/** Hijri (Umm al-Qura) date, e.g. "14 Jumada II 1448 AH". */
export function formatHijri(date: Date, locale: Locale): string {
  return new Intl.DateTimeFormat(`${locale === "ar" ? "ar-AE" : "en"}-u-ca-islamic-umalqura-nu-latn`, {
    timeZone: TIME_ZONE,
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date);
}
