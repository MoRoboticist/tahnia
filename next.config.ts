import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";
import { withSentryConfig } from "@sentry/nextjs/config";

const withNextIntl = createNextIntlPlugin("./i18n/request.ts");

const nextConfig: NextConfig = {
  // Cache Components is off for M0: pages read the session per request.
  // See docs/decisions.md.
  // Tailwind CSS v4 runs as a Turbopack loader (set up by create-next-app).
  turbopack: {
    rules: {
      "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" },
    },
  },
  env: {
    // The browser Sentry SDK reads the same DSN as the server (see docs/decisions.md).
    NEXT_PUBLIC_SENTRY_DSN: process.env.SENTRY_DSN ?? "",
  },
};

export default withSentryConfig(withNextIntl(nextConfig), {
  silent: !process.env.CI,
  telemetry: false,
  // Source maps upload only when SENTRY_AUTH_TOKEN, SENTRY_ORG and SENTRY_PROJECT are set (optional).
  sourcemaps: { disable: !process.env.SENTRY_AUTH_TOKEN },
  // Route browser error reports through our own domain so ad blockers don't drop them.
  tunnelRoute: "/monitoring",
});
