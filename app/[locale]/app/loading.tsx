import { getTranslations } from "next-intl/server";

export default async function Loading() {
  const t = await getTranslations("common");
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-4 px-4 py-12" aria-busy="true">
      <span className="sr-only" role="status">{t("loading")}</span>
      <div className="h-8 w-40 animate-pulse rounded-input bg-ink-900/10" />
      <div className="h-48 animate-pulse rounded-card bg-ink-900/5" />
    </main>
  );
}
