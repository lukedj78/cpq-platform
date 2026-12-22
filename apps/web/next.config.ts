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
    "@cpq-platform/mcp",
  ],
  typedRoutes: false,
  // Valbrina Serramenti, the made-up customer's site that embeds the widget (boards V1, V2), served from
  // public/demo/valbrina with clean addresses.
  async rewrites() {
    return [
      { source: "/demo/valbrina", destination: "/demo/valbrina/index.html" },
      { source: "/demo/valbrina/finestra", destination: "/demo/valbrina/finestra.html" },
    ];
  },
  experimental: {
    // Board P27: an industry pack arrives as a .zip the browser compresses (up to 5 MB of JSON
    // inflated, ADR 0017). Kept under Vercel's 4.5 MB request ceiling.
    serverActions: { bodySizeLimit: "4mb" },
  },
};

export default createNextIntlPlugin("./i18n/request.ts")(nextConfig);
