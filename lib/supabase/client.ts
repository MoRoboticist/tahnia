"use client";

import { createBrowserClient } from "@supabase/ssr";

/** Browser Supabase client (used for direct uploads to signed URLs). */
export function createClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) throw new Error("Supabase is not configured.");
  return createBrowserClient(url, key);
}
