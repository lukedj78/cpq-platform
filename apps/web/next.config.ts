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
  poweredByHeader: false,
  // On every answer: files are what their type says, and an address of the app
  // never leaves whole for another site. Who may frame a page is decided in proxy.ts.
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        ],
      },
    ];
  },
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
