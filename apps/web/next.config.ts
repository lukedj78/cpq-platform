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
};

export default createNextIntlPlugin("./i18n/request.ts")(nextConfig);
