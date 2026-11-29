import { getLocale, getTranslations } from "next-intl/server";
import { Button } from "@/components/ui/button";
import { signOut } from "@/app/[locale]/app/actions";
import { SiteHeader } from "./site-header";

/** Header for signed-in pages: logo, language switch, sign out. */
export async function AppHeader() {
  const locale = await getLocale();
  const t = await getTranslations("nav");
  return (
    <SiteHeader>
      <form action={signOut}>
        <input type="hidden" name="locale" value={locale} />
        <Button type="submit" variant="ghost" size="sm">
          {t("signOut")}
        </Button>
      </form>
    </SiteHeader>
  );
}
