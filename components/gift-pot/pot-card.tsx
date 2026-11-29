import { useLocale, useTranslations } from "next-intl";
import { Gift, Users } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { formatAed } from "@/lib/money";
import type { PotSummary } from "@/lib/gift-pot/service";

/**
 * The group gift pot as contributors see it: total collected, how many people
 * chipped in and progress to the target. Never anyone's individual amount.
 */
export function PotCard({
  pot,
  slug,
  open,
  compact = false,
  showAction = true,
}: {
  pot: PotSummary;
  slug: string;
  open: boolean;
  compact?: boolean;
  /** False on the Chip in page itself, where the form is the action. */
  showAction?: boolean;
}) {
  const t = useTranslations("pot");
  const locale = useLocale() as "en" | "ar";
  return (
    <section aria-labelledby="pot-title" className="flex flex-col gap-3 rounded-card bg-white p-4 shadow-sm" data-testid="pot-card">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="flex size-10 items-center justify-center rounded-full bg-saffron-400/30 text-coral-700">
            <Gift aria-hidden className="size-5" />
          </span>
          <div>
            <h2 id="pot-title" className="text-sm font-semibold text-ink-600">
              {t("title")}
            </h2>
            <p className="text-xl font-bold" data-testid="pot-total">
              {formatAed(pot.totalFils, locale)}
            </p>
          </div>
        </div>
        <p className="flex items-center gap-1 text-sm text-ink-600">
          <Users aria-hidden className="size-4" />
          {t("people", { count: pot.contributors })}
        </p>
      </div>
      {pot.percent !== null && pot.targetFils ? (
        <div className="flex flex-col gap-1">
          <div
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={pot.percent}
            aria-label={t("progressLabel")}
            className="h-3 overflow-hidden rounded-full bg-cream-50"
          >
            <div className="h-full rounded-full bg-saffron-400" style={{ width: `${pot.percent}%` }} />
          </div>
          <p className="text-sm text-ink-600">{t("target", { percent: pot.percent, target: formatAed(pot.targetFils, locale) })}</p>
        </div>
      ) : null}
      {!compact ? <p className="text-sm text-ink-600">{t("private")}</p> : null}
      {!showAction ? null : open ? (
        <Button asChild variant={compact ? "secondary" : "primary"}>
          <Link href={`/b/${slug}/pay`} data-testid="chip-in">
            {pot.suggestedFils ? t("chipInAmount", { amount: formatAed(pot.suggestedFils, locale) }) : t("chipIn")}
          </Link>
        </Button>
      ) : (
        <p className="text-sm font-semibold text-ink-600">{t("closed")}</p>
      )}
    </section>
  );
}
