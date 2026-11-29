import * as Sentry from "@sentry/nextjs";

// NEXT_PUBLIC_SENTRY_DSN is copied from SENTRY_DSN in next.config.ts (no extra variable needed).
const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;

Sentry.init({
  dsn: dsn || undefined,
  enabled: Boolean(dsn),
  tracesSampleRate: 0.1,
  // Board content is personal data: don't send user info, cookies, bodies or query strings.
  dataCollection: { userInfo: false, cookies: false, httpBodies: [], urlQueryParams: false },
});

export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
