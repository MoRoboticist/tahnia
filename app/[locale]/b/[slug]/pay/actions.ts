"use server";

import { redirect } from "next/navigation";
import { hasLocale } from "next-intl";
import { routing } from "@/i18n/routing";
import { getPublicBoardBySlug } from "@/lib/posts/service";
import { startContribution } from "@/lib/gift-pot/service";
import type { ContributionError } from "@/lib/gift-pot/rules";

export type ChipInState = { error?: ContributionError | "nameRequired" | "emailRequired" | "invalidAmount" };

/** US-05: start a payment and go to the provider's hosted checkout. No card data touches our servers. */
export async function chipInAction(slug: string, _prev: ChipInState, formData: FormData): Promise<ChipInState> {
  const board = await getPublicBoardBySlug(slug);
  if (!board) return { error: "potClosed" };
  const localeValue = String(formData.get("locale") ?? "");
  const locale = hasLocale(routing.locales, localeValue) ? localeValue : board.locale;
  const aed = String(formData.get("amountAed") ?? "").trim();
  if (!/^\d{1,6}$/.test(aed)) return { error: "invalidAmount" };
  const method = formData.get("method") === "aani" ? "aani" : "card";

  const result = await startContribution(board, {
    name: String(formData.get("name") ?? ""),
    email: String(formData.get("email") ?? ""),
    amountFils: Number(aed) * 100,
    method,
    showAmountToOrganiser: formData.get("showAmount") === "on",
    locale,
  });
  if (!result.ok) return { error: result.error };
  redirect(result.checkoutUrl);
}
