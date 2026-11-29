import "server-only";
import { redirect } from "next/navigation";
import type { Locale } from "@/i18n/routing";
import { getCurrentUser } from "@/lib/supabase/server";

/** The signed-in user, or a redirect to sign-in that comes back to `returnTo`. */
export async function requireUser(locale: Locale, returnTo: string) {
  const user = await getCurrentUser();
  if (!user) redirect(`/${locale}/signin?next=${encodeURIComponent(returnTo)}`);
  return user;
}
