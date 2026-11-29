import { getTranslations, setRequestLocale } from "next-intl/server";
import { hasLocale } from "next-intl";
import { redirect } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { AuthShell } from "@/components/auth/auth-shell";
import { SignUpForm } from "@/components/auth/account-forms";
import { getCurrentUser } from "@/lib/supabase/server";
import { safeNextPath } from "@/lib/auth/redirect";

/** Create an account (email + password). */
export default async function SignUpPage({ params, searchParams }: PageProps<"/[locale]/signup">) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return null;
  setRequestLocale(locale);
  if (await getCurrentUser()) redirect({ href: "/app", locale });
  const query = await searchParams;
  const next = typeof query.next === "string" ? safeNextPath(query.next, locale) : undefined;
  const t = await getTranslations("signup");
  return (
    <AuthShell title={t("title")} subtitle={t("subtitle")}>
      <SignUpForm next={next} />
    </AuthShell>
  );
}
