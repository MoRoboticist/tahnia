import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { hasLocale } from "next-intl";
import { CheckCircle2, Loader2, XCircle } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { SiteHeader } from "@/components/site/site-header";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { RefreshWhilePending } from "@/components/gift-pot/refresh-while-pending";
import { formatAed } from "@/lib/money";
import { getContributionStatus } from "@/lib/gift-pot/service";
import { getPublicBoardBySlug } from "@/lib/posts/service";

/** After checkout: waits for the provider's webhook, then shows paid or failed. */
export default async function ChipInDonePage({ params, searchParams }: PageProps<"/[locale]/b/[slug]/pay/done">) {
  const { locale, slug } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const board = await getPublicBoardBySlug(slug);
  if (!board) notFound();
  const query = await searchParams;
  const status = await getContributionStatus(board, typeof query.c === "string" ? query.c : "");
  if (!status) notFound();
  const t = await getTranslations("chipIn.done");

  return (
    <>
      <SiteHeader />
      <main id="main" className="mx-auto flex w-full max-w-md flex-col gap-4 px-4 pb-16 pt-6">
        <Card className="flex flex-col items-center gap-3 text-center" data-testid={`payment-${status.status}`}>
          {status.status === "pending" ? (
            <>
              <RefreshWhilePending />
              <Loader2 aria-hidden className="size-10 animate-spin text-coral-500" />
              <h1 className="text-xl font-bold" role="status">{t("pendingTitle")}</h1>
              <p className="text-ink-600">{t("pendingBody")}</p>
            </>
          ) : status.status === "succeeded" ? (
            <>
              <CheckCircle2 aria-hidden className="size-10 text-teal-600" />
              <h1 className="text-xl font-bold">{t("paidTitle")}</h1>
              <p className="text-ink-600">{t("paidBody", { amount: formatAed(status.amountFils, locale) })}</p>
            </>
          ) : (
            <>
              <XCircle aria-hidden className="size-10 text-danger-600" />
              <h1 className="text-xl font-bold">{t("failedTitle")}</h1>
              <p className="text-ink-600">{t("failedBody")}</p>
              <Button asChild variant="secondary">
                <Link href={`/b/${slug}/pay`}>{t("tryAgain")}</Link>
              </Button>
            </>
          )}
          <Button asChild variant={status.status === "succeeded" ? "primary" : "ghost"}>
            <Link href={`/b/${slug}`}>{t("backToBoard")}</Link>
          </Button>
        </Card>
      </main>
    </>
  );
}
