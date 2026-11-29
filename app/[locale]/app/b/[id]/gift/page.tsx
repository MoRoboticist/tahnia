import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { hasLocale } from "next-intl";
import { ArrowLeft, Gift, Sparkles } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { AppHeader } from "@/components/site/app-header";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";
import { ConfirmSubmit } from "@/components/ui/confirm-submit";
import { Badge } from "@/components/ui/badge";
import { requireUser } from "@/lib/auth/session";
import { BoardAccessError, getBoardForOrganiser } from "@/lib/boards/service";
import { getGiftOrder, giftOptionsFor, type GiftChoice } from "@/lib/gift-pot/gifts";
import { formatAed } from "@/lib/money";
import { chooseGiftAction } from "../../actions";

/** Screen 7 — Gift chooser: 3 suggestions that fit the pot, or browse the catalogue. */
export default async function GiftChooserPage({ params, searchParams }: PageProps<"/[locale]/app/b/[id]/gift">) {
  const { locale, id } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const user = await requireUser(locale, `/${locale}/app/b/${id}/gift`);
  let board;
  try {
    ({ board } = await getBoardForOrganiser(id, user.id));
  } catch (e) {
    if (e instanceof BoardAccessError) notFound();
    throw e;
  }
  if (!board.giftPotEnabled) notFound();
  const t = await getTranslations("giftChooser");
  const query = await searchParams;
  const error = typeof query.error === "string" ? query.error : null;
  const order = await getGiftOrder(board.id);
  const { pot, suggestions, catalogue } = await giftOptionsFor(board);

  const choose = (item: GiftChoice) => (
    <form action={chooseGiftAction}>
      <input type="hidden" name="boardId" value={board.id} />
      <input type="hidden" name="locale_ui" value={locale} />
      <input type="hidden" name="sku" value={item.sku} />
      <ConfirmSubmit size="sm" confirmMessage={t("confirm", { title: item.title, amount: formatAed(item.cardValueFils, locale) })} data-testid={`choose-${item.sku}`}>
        {t("choose")}
      </ConfirmSubmit>
    </form>
  );

  const itemCard = (item: GiftChoice, suggested: boolean) => (
    <Card key={item.sku} className="flex flex-col gap-2 p-4">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-input bg-cream-50 text-coral-700">
            <Gift aria-hidden className="size-5" />
          </span>
          <div>
            <p className="font-semibold">{item.title}</p>
            <p className="text-sm text-ink-600">{t(`categories.${item.category}` as "categories.shopping")}</p>
          </div>
        </div>
        <p className="text-lg font-bold">{formatAed(item.cardValueFils, locale)}</p>
      </div>
      {suggested ? (
        <p className="flex items-center gap-1 text-sm text-ink-600">
          <Sparkles aria-hidden className="size-4 text-saffron-400" />
          {t("reasonPopular")}
        </p>
      ) : null}
      <p className="text-sm text-ink-600">
        {item.cardValueFils > item.minPriceFils ? t("leftoverOnCard", { from: formatAed(item.minPriceFils, locale) }) : null}
        {item.leftoverFils > 0 ? ` ${t("leftoverOver", { amount: formatAed(item.leftoverFils, locale) })}` : null}
      </p>
      {board.status === "closed" && !order ? <div>{choose(item)}</div> : null}
    </Card>
  );

  return (
    <>
      <AppHeader />
      <main id="main" className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 pb-12 pt-4">
        <div>
          <Button asChild variant="ghost" size="sm">
            <Link href={`/app/b/${board.id}`}>
              <ArrowLeft aria-hidden className="size-4 rtl:rotate-180" />
              {board.title}
            </Link>
          </Button>
        </div>
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-bold">{t("title")}</h1>
          <p className="text-ink-600">{t("subtitle", { amount: formatAed(pot.totalFils, locale), count: pot.contributors })}</p>
        </div>
        {error ? (
          <p role="alert" className="rounded-input bg-danger-600/10 px-3 py-2 text-sm text-danger-600">
            {t(`errors.${error}` as "errors.notClosed")}
          </p>
        ) : null}

        {board.status === "collecting" || board.status === "draft" ? (
          <Card className="flex flex-col gap-2">
            <CardTitle>{t("notYetTitle")}</CardTitle>
            <CardDescription>{t("notYetBody")}</CardDescription>
          </Card>
        ) : null}

        {order ? (
          <Card className="flex flex-col gap-2" data-testid="gift-order">
            <CardTitle>{t("chosenTitle")}</CardTitle>
            <CardDescription>{order.payoutHold ? t("heldBody") : t("issuedBody", { amount: formatAed(order.amountFils, locale) })}</CardDescription>
            {order.payoutHold ? <Badge tone="highlight">{t("held")}</Badge> : <Badge tone="success">{t("issued")}</Badge>}
          </Card>
        ) : null}

        {board.status === "closed" && !order && pot.totalFils > 0 ? (
          <>
            <section aria-labelledby="suggested" className="flex flex-col gap-3">
              <h2 id="suggested" className="text-lg font-semibold">
                {t("suggestionsTitle")}
              </h2>
              {suggestions.length === 0 ? <p className="text-ink-600">{t("nothingFits")}</p> : null}
              <div className="grid gap-3">{suggestions.map((item) => itemCard(item, true))}</div>
            </section>
            <details className="flex flex-col gap-3">
              <summary className="cursor-pointer text-lg font-semibold">{t("browseTitle", { count: catalogue.length })}</summary>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">{catalogue.map((item) => itemCard(item, false))}</div>
            </details>
            <p className="text-sm text-ink-600">{t("voteLater")}</p>
          </>
        ) : null}
        {board.status === "closed" && !order && pot.totalFils === 0 ? <p className="text-ink-600">{t("emptyPot")}</p> : null}
      </main>
    </>
  );
}
