"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { hasLocale } from "next-intl";
import { routing, type Locale } from "@/i18n/routing";
import { originFromHeaders, supabasePublicEnv } from "@/lib/env";
import { safeNextPath } from "@/lib/auth/redirect";
import { createClient } from "@/lib/supabase/server";
import { rules } from "@/lib/config/rules";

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

export type PasswordSignInState =
  | { status: "idle" }
  | { status: "error"; code: "invalidCredentials" | "emailNotConfirmed" | "notConfigured" | "generic" };

/** Main sign-in: email + password (brief → screen 2, founder change 29 Nov 2026). */
export async function signInWithPassword(
  _prev: PasswordSignInState,
  formData: FormData,
): Promise<PasswordSignInState> {
  const locale = readLocale(formData);
  if (!supabasePublicEnv()) return { status: "error", code: "notConfigured" };
  const email = z.email().safeParse(String(formData.get("email") ?? "").trim());
  const password = String(formData.get("password") ?? "");
  if (!email.success || password.length === 0) return { status: "error", code: "invalidCredentials" };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email: email.data, password });
  if (error) {
    if (error.code === "email_not_confirmed") return { status: "error", code: "emailNotConfirmed" };
    if (error.code === "invalid_credentials" || error.status === 400) return { status: "error", code: "invalidCredentials" };
    return { status: "error", code: "generic" };
  }
  const next = formData.get("next");
  redirect(safeNextPath(typeof next === "string" ? next : null, locale));
}

export type SignUpState =
  | { status: "idle" }
  | { status: "confirm"; email: string }
  | {
      status: "error";
      code: "nameRequired" | "invalidEmail" | "weakPassword" | "alreadyRegistered" | "notConfigured" | "generic";
    };

/** Create an account with email + password. If Supabase requires email confirmation, ask them to check their inbox. */
export async function signUp(_prev: SignUpState, formData: FormData): Promise<SignUpState> {
  const locale = readLocale(formData);
  if (!supabasePublicEnv()) return { status: "error", code: "notConfigured" };
  const name = String(formData.get("name") ?? "").trim();
  const email = z.email().safeParse(String(formData.get("email") ?? "").trim());
  const password = String(formData.get("password") ?? "");
  if (!name || name.length > 80) return { status: "error", code: "nameRequired" };
  if (!email.success) return { status: "error", code: "invalidEmail" };
  if (password.length < rules.auth.passwordMinLength) return { status: "error", code: "weakPassword" };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email: email.data,
    password,
    options: { emailRedirectTo: await callbackUrl(locale, formData.get("next")), data: { full_name: name, locale } },
  });
  if (error) {
    if (error.code === "user_already_exists") return { status: "error", code: "alreadyRegistered" };
    if (error.code === "weak_password") return { status: "error", code: "weakPassword" };
    return { status: "error", code: "generic" };
  }
  // With "Confirm email" off in Supabase, the account is signed in straight away.
  if (data.session) {
    const next = formData.get("next");
    redirect(safeNextPath(typeof next === "string" ? next : null, locale));
  }
  return { status: "confirm", email: email.data };
}

export type ResetRequestState = { status: "idle" } | { status: "sent"; email: string } | { status: "error"; code: "invalidEmail" | "notConfigured" };

/** Email a link that signs them in and opens /reset-password. Always says "sent" so it can't reveal who has an account. */
export async function requestPasswordReset(_prev: ResetRequestState, formData: FormData): Promise<ResetRequestState> {
  const locale = readLocale(formData);
  if (!supabasePublicEnv()) return { status: "error", code: "notConfigured" };
  const email = z.email().safeParse(String(formData.get("email") ?? "").trim());
  if (!email.success) return { status: "error", code: "invalidEmail" };
  const supabase = await createClient();
  const origin = originFromHeaders(await headers());
  await supabase.auth.resetPasswordForEmail(email.data, {
    redirectTo: `${origin}/auth/callback?next=${encodeURIComponent(`/${locale}/reset-password`)}&locale=${locale}`,
  });
  return { status: "sent", email: email.data };
}

export type UpdatePasswordState = { status: "idle" } | { status: "error"; code: "weakPassword" | "mismatch" | "notSignedIn" | "generic" };

/** Set a new password (after following the reset link, which signs them in). */
export async function updatePassword(_prev: UpdatePasswordState, formData: FormData): Promise<UpdatePasswordState> {
  const locale = readLocale(formData);
  const password = String(formData.get("password") ?? "");
  if (password.length < rules.auth.passwordMinLength) return { status: "error", code: "weakPassword" };
  if (password !== String(formData.get("confirm") ?? "")) return { status: "error", code: "mismatch" };
  if (!supabasePublicEnv()) return { status: "error", code: "generic" };
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return { status: "error", code: "notSignedIn" };
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { status: "error", code: error.code === "weak_password" ? "weakPassword" : "generic" };
  redirect(`/${locale}/app?passwordUpdated=1`);
}
