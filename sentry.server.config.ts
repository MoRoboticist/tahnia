import * as Sentry from "@sentry/nextjs";

Sentry.init({
  dsn: process.env.SENTRY_DSN || undefined,
  enabled: Boolean(process.env.SENTRY_DSN),
  environment: process.env.VERCEL_ENV ?? process.env.NODE_ENV,
  tracesSampleRate: 0.1,
  // Board content is personal data: don't send user info, cookies, bodies or query strings.
  dataCollection: { userInfo: false, cookies: false, httpBodies: [], urlQueryParams: false },
});
