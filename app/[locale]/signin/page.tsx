import { getTranslations, setRequestLocale } from "next-intl/server";
import { hasLocale } from "next-intl";
import { redirect } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { AuthShell } from "@/components/auth/auth-shell";
import { getCurrentUser } from "@/lib/supabase/server";
import { safeNextPath } from "@/lib/auth/redirect";
import { SignInForm } from "./signin-form";

/** Screen 2 — Sign in: email + password, or an emailed link, or Google. */
export default async function SignInPage({ params, searchParams }: PageProps<"/[locale]/signin">) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return null;
  setRequestLocale(locale);
  const query = await searchParams;
  const next = typeof query.next === "string" ? safeNextPath(query.next, locale) : undefined;
  const error = typeof query.error === "string" ? query.error : undefined;

  if (await getCurrentUser()) {
    redirect({ href: next ? next.replace(/^\/(en|ar)/, "") || "/app" : "/app", locale });
  }

  const t = await getTranslations("signin");
  return (
    <AuthShell title={t("title")} subtitle={t("subtitle")}>
      <SignInForm next={next} initialError={error} />
    </AuthShell>
  );
}
