import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const nextConfig: NextConfig = {
  transpilePackages: [
    "@cpq-platform/ui",
    "@cpq-platform/auth",
    "@cpq-platform/db",
    "@cpq-platform/email",
    "@cpq-platform/config",
    "@cpq-platform/engine",
    "@cpq-platform/services",
  ],
  typedRoutes: false,
  experimental: {
    // Board P27: an industry pack arrives as a .zip the browser compresses (up to 5 MB of JSON
    // inflated, ADR 0017). Kept under Vercel's 4.5 MB request ceiling.
    serverActions: { bodySizeLimit: "4mb" },
  },
};

export default createNextIntlPlugin("./i18n/request.ts")(nextConfig);
