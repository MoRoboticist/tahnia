import { getTranslations, setRequestLocale } from "next-intl/server";
import { hasLocale } from "next-intl";
import { routing } from "@/i18n/routing";
import { AuthShell } from "@/components/auth/auth-shell";
import { ForgotPasswordForm } from "@/components/auth/account-forms";

/** "Forgot password?": request a reset link. */
export default async function ForgotPasswordPage({ params }: PageProps<"/[locale]/forgot-password">) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return null;
  setRequestLocale(locale);
  const t = await getTranslations("forgotPassword");
  return (
    <AuthShell title={t("title")} subtitle={t("subtitle")} showContributorNote={false}>
      <ForgotPasswordForm />
    </AuthShell>
  );
}
