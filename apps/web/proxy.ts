import { widgetService } from "@cpq-platform/services";
import type { NextRequest } from "next/server";
import createMiddleware from "next-intl/middleware";
import { getDb } from "@/lib/server/db";
import { blockedFrame } from "@/lib/widget/share";
import { routing } from "./i18n/routing";

const intl = createMiddleware(routing);
const EMBED = /^\/(?:[a-z]{2}\/)?embed\/([^/]+)\//;

/**
 * Locale routing, plus the widget's frame rule (boards C8, H8): the configurator on /embed/… shows only inside
 * the sites its organization allowed. Every other page shows only inside this app's own, never in someone else's.
 */
export default async function proxy(request: NextRequest) {
  const response = intl(request);
  const embed = EMBED.exec(request.nextUrl.pathname);
  const sites = embed?.[1]
    ? await widgetService.frameAncestors(getDb(), decodeURIComponent(embed[1])).catch(() => [])
    : [];
  // H8: inside a site that is not allowed the page shows only why (nothing to click), so any site may show it.
  const blocked = embed !== null && blockedFrame(request.headers, request.nextUrl.origin, sites);
  response.headers.set(
    "Content-Security-Policy",
    blocked ? "frame-ancestors *" : `frame-ancestors 'self' ${sites.join(" ")}`.trim(),
  );
  return response;
}

export const config = {
  // Everything except the auth API, Next internals, eve's routes (withEve forwards /eve/v1 to the agent), the demo
  // customer's site, BotID's own addresses (149e9513…, F6.8.15) and files with an extension.
  matcher: "/((?!api|_next|_vercel|eve/|demo/valbrina|149e9513-01fa-4fb0-aad4-566afd725d1b|.*\\..*).*)",
};
