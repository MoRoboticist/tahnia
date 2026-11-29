import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Cache Components is off for M0: every page here reads the session or the
  // locale per request. See docs/decisions.md.
};

export default nextConfig;
