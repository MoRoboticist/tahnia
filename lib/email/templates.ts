import { createTranslator } from "next-intl";
import en from "@/messages/en.json";
import ar from "@/messages/ar.json";
import { tokens } from "@/lib/design/tokens";
import type { TemplateId } from "@/lib/providers/email";

/**
 * Transactional email templates in English and Arabic (right-to-left).
 * Plain, table-free HTML that renders in every mail app; brand colours from
 * lib/design/tokens.ts. Text comes from the `emails` messages. See docs/decisions.md.
 */
export type RenderedEmail = { subject: string; html: string; text: string };

const escape = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

type Data = Record<string, string | number>;

function layout(locale: "en" | "ar", parts: { heading: string; body: string; cta: string; url: string; note: string; footer: string }) {
  const dir = locale === "ar" ? "rtl" : "ltr";
  const align = locale === "ar" ? "right" : "left";
  const html = `<!doctype html><html lang="${locale}" dir="${dir}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"></head>
<body style="margin:0;padding:24px;background:${tokens.cream50};font-family:'Readex Pro',Arial,sans-serif;color:${tokens.ink900};text-align:${align}">
<div style="max-width:520px;margin:0 auto;background:${tokens.white};border-radius:16px;padding:32px">
<p style="margin:0 0 24px;font-size:20px;font-weight:700;color:${locale === "ar" ? tokens.coral700 : tokens.ink900}">${locale === "ar" ? "تهنئة" : "tahnia"}</p>
<h1 style="margin:0 0 12px;font-size:24px">${escape(parts.heading)}</h1>
<p style="margin:0 0 24px;font-size:16px;line-height:1.6;color:${tokens.ink600}">${escape(parts.body)}</p>
<p style="margin:0 0 24px"><a href="${escape(parts.url)}" style="display:inline-block;background:${tokens.coral700};color:${tokens.white};text-decoration:none;font-weight:700;padding:12px 24px;border-radius:9999px">${escape(parts.cta)}</a></p>
<p style="margin:0;font-size:14px;color:${tokens.ink600}">${escape(parts.note)}</p>
</div>
<p style="max-width:520px;margin:16px auto 0;font-size:12px;color:${tokens.ink600}">${escape(parts.footer)}</p>
</body></html>`;
  const text = `${parts.heading}\n\n${parts.body}\n\n${parts.cta}: ${parts.url}\n\n${parts.note}\n\n${parts.footer}`;
  return { html, text };
}

export function renderEmail(template: TemplateId, locale: "en" | "ar", data: Data): RenderedEmail {
  const t = createTranslator({ locale, messages: locale === "ar" ? ar : en, namespace: "emails" });
  const str = (k: string) => String(data[k] ?? "");
  switch (template) {
    case "reveal": {
      const values = { organiser: str("organiser"), title: str("title"), count: Number(data.count ?? 0) };
      return {
        subject: t("reveal.subject", values),
        ...layout(locale, { heading: t("reveal.heading"), body: t("reveal.body", values), cta: t("reveal.cta"), url: str("url"), note: t("reveal.note"), footer: t("footer") }),
      };
    }
    case "post_edit_link": {
      const values = { name: str("name"), title: str("title") };
      return {
        subject: t("postEditLink.subject", values),
        ...layout(locale, { heading: t("postEditLink.heading"), body: t("postEditLink.body", values), cta: t("postEditLink.cta"), url: str("url"), note: t("postEditLink.note"), footer: t("footer") }),
      };
    }
    case "receipt": {
      const values = { title: str("title"), amount: str("amount"), fee: str("fee"), total: str("total") };
      return {
        subject: t("receipt.subject", values),
        ...layout(locale, { heading: t("receipt.heading"), body: t("receipt.body", values), cta: t("receipt.cta"), url: str("url"), note: t("receipt.note"), footer: t("footer") }),
      };
    }
    case "refund": {
      const values = { title: str("title"), total: str("total") };
      return {
        subject: t("refund.subject", values),
        ...layout(locale, { heading: t("refund.heading"), body: t("refund.body", values), cta: t("refund.cta"), url: str("url"), note: t("refund.note"), footer: t("footer") }),
      };
    }
    case "gift_code": {
      const values = { code: str("code"), title: str("title") };
      return {
        subject: t("giftCode.subject", values),
        ...layout(locale, { heading: t("giftCode.heading", values), body: t("giftCode.body", values), cta: t("giftCode.cta"), url: str("url"), note: t("giftCode.note"), footer: t("footer") }),
      };
    }
    default:
      throw new Error(`Email template "${template}" arrives in a later milestone.`);
  }
}
