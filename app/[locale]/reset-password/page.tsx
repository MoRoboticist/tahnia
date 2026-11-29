import { getTranslations, setRequestLocale } from "next-intl/server";
import { hasLocale } from "next-intl";
import { redirect } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { AuthShell } from "@/components/auth/auth-shell";
import { ResetPasswordForm } from "@/components/auth/account-forms";
import { getCurrentUser } from "@/lib/supabase/server";

/** Set a new password. The reset email's link signs the person in, then lands here. */
export default async function ResetPasswordPage({ params }: PageProps<"/[locale]/reset-password">) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return null;
  setRequestLocale(locale);
  if (!(await getCurrentUser())) redirect({ href: "/forgot-password", locale });
  const t = await getTranslations("resetPassword");
  return (
    <AuthShell title={t("title")} subtitle={t("subtitle")} showContributorNote={false}>
      <ResetPasswordForm />
    </AuthShell>
  );
}
