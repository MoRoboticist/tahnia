"use server";

import { redirect } from "next/navigation";
import { hasLocale } from "next-intl";
import { routing } from "@/i18n/routing";
import { createClient } from "@/lib/supabase/server";
import { supabasePublicEnv } from "@/lib/env";

export async function signOut(formData: FormData) {
  const value = formData.get("locale");
  const locale = typeof value === "string" && hasLocale(routing.locales, value) ? value : "en";
  if (supabasePublicEnv()) {
    const supabase = await createClient();
    await supabase.auth.signOut();
  }
  redirect(`/${locale}`);
}
