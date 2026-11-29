import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";

export default async function BoardNotFound() {
  const t = await getTranslations("board");
  const tNf = await getTranslations("notFound");
  return (
    <main id="main" className="mx-auto flex w-full max-w-md flex-col items-center gap-3 px-4 py-16 text-center">
      <h1 className="text-2xl font-bold">{t("notFoundTitle")}</h1>
      <p className="text-ink-600">{t("notFoundBody")}</p>
      <Button asChild>
        <Link href="/">{tNf("back")}</Link>
      </Button>
    </main>
  );
}
