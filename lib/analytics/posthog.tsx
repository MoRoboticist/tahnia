"use client";

import { useEffect } from "react";
import posthog from "posthog-js";

/** EU cloud (docs/brief.md → Monitoring and analytics: PostHog, EU hosting). */
export const POSTHOG_HOST = "https://eu.i.posthog.com";

/**
 * Initialises PostHog when NEXT_PUBLIC_POSTHOG_KEY is set, with every automatic
 * capture switched off: M0 sends no events. Product events arrive in M6.
 */
export function PostHogProvider({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    const key = process.env.NEXT_PUBLIC_POSTHOG_KEY;
    if (!key || posthog.__loaded) return;
    posthog.init(key, {
      api_host: POSTHOG_HOST,
      autocapture: false,
      capture_pageview: false,
      capture_pageleave: false,
      capture_exceptions: false,
      disable_session_recording: true,
      disable_surveys: true,
      persistence: "memory",
    });
  }, []);
  return <>{children}</>;
}
