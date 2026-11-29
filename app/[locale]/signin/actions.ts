"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { hasLocale } from "next-intl";
import { routing, type Locale } from "@/i18n/routing";
import { originFromHeaders, supabasePublicEnv } from "@/lib/env";
import { safeNextPath } from "@/lib/auth/redirect";
import { createClient } from "@/lib/supabase/server";
import { passwordSignInEnabled } from "@/lib/auth/password-signin";

export type EmailSignInState =
  | { status: "idle" }
  | { status: "sent"; email: string }
  | { status: "error"; code: "invalidEmail" | "sendFailed" | "notConfigured" };

function readLocale(formData: FormData): Locale {
  const value = formData.get("locale");
  return typeof value === "string" && hasLocale(routing.locales, value) ? value : routing.defaultLocale;
}

async function callbackUrl(locale: Locale, next: FormDataEntryValue | null) {
  const target = safeNextPath(typeof next === "string" ? next : null, locale);
  const origin = originFromHeaders(await headers());
  return `${origin}/auth/callback?next=${encodeURIComponent(target)}&locale=${locale}`;
}

export async function signInWithEmail(
  _prev: EmailSignInState,
  formData: FormData,
): Promise<EmailSignInState> {
  const parsed = z.email().safeParse(String(formData.get("email") ?? "").trim());
  if (!parsed.success) return { status: "error", code: "invalidEmail" };
  if (!supabasePublicEnv()) return { status: "error", code: "notConfigured" };

  const locale = readLocale(formData);
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithOtp({
    email: parsed.data,
    options: {
      emailRedirectTo: await callbackUrl(locale, formData.get("next")),
      shouldCreateUser: true,
      data: { locale },
    },
  });
  if (error) return { status: "error", code: "sendFailed" };
  return { status: "sent", email: parsed.data };
}

export async function signInWithGoogle(formData: FormData) {
  const locale = readLocale(formData);
  if (!supabasePublicEnv()) redirect(`/${locale}/signin?error=notConfigured`);

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: await callbackUrl(locale, formData.get("next")) },
  });
  if (error || !data.url) redirect(`/${locale}/signin?error=googleFailed`);
  redirect(data.url);
}

export type PasswordSignInState = { status: "idle" } | { status: "error"; code: "invalidCredentials" | "notConfigured" };

/** Test accounts only (ENABLE_PASSWORD_SIGNIN=1): sign in with an email and password made in Supabase. */
export async function signInWithPassword(
  _prev: PasswordSignInState,
  formData: FormData,
): Promise<PasswordSignInState> {
  const locale = readLocale(formData);
  if (!passwordSignInEnabled() || !supabasePublicEnv()) return { status: "error", code: "notConfigured" };
  const email = z.email().safeParse(String(formData.get("email") ?? "").trim());
  const password = String(formData.get("password") ?? "");
  if (!email.success || password.length === 0) return { status: "error", code: "invalidCredentials" };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email: email.data, password });
  if (error) return { status: "error", code: "invalidCredentials" };
  const next = formData.get("next");
  redirect(safeNextPath(typeof next === "string" ? next : null, locale));
}
