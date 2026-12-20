import "server-only";
import { isOrgRole } from "@cpq-platform/auth/permissions";
import {
  type Impersonation,
  platformImpersonationService,
  type ServiceContext,
  ServiceError,
} from "@cpq-platform/services";
import { headers } from "next/headers";
import { getLocale } from "next-intl/server";
import { cache } from "react";
import { redirect } from "@/i18n/navigation";
import { getAuth } from "./auth";
import { getDb } from "./db";

type Read =
  | { ok: true; ctx: ServiceContext; impersonation: Impersonation | null }
  | { ok: false; reason: "signed-out" | "no-organization" };

/**
 * The signed-in user, their active organization and their role in it, read once per request.
 * Tenant and role come from the session and the membership row, never from the request.
 */
const read = cache(async (): Promise<Read> => {
  const requestHeaders = await headers(); // first: makes the route dynamic before the database is touched
  const auth = getAuth();
  const session = await auth.api.getSession({ headers: requestHeaders });
  if (!session) return { ok: false, reason: "signed-out" };
  const organizationId = session.session.activeOrganizationId;
  if (!organizationId) return { ok: false, reason: "no-organization" };
  const member = await auth.api.getActiveMember({ headers: requestHeaders });
  const role = member?.role.split(",")[0]?.trim() ?? "";
  if (!member || !isOrgRole(role)) return { ok: false, reason: "no-organization" };
  // Board P19: an operator inside this account. Read-only unless the access was opened as full; the session
  // says only who opened it, the platform's register says how.
  const impersonation = (session.session as { impersonatedBy?: string | null }).impersonatedBy
    ? await platformImpersonationService.current(getDb(), session.session.id)
    : null;
  const readOnly =
    Boolean((session.session as { impersonatedBy?: string | null }).impersonatedBy) && impersonation?.mode !== "full";
  return {
    ok: true,
    ctx: {
      organizationId,
      userId: session.user.id,
      role,
      channel: "ui",
      ...(readOnly ? { readOnly } : {}),
      source: sessionSource(session.session),
    },
    impersonation,
  };
});

/** Board C29: the session's device and address for the activity register; the address keeps its first half only. */
export function sessionSource(s: { ipAddress?: string | null; userAgent?: string | null }): ServiceContext["source"] {
  const ua = s.userAgent ?? "";
  const device = [
    [/iPhone/, "iPhone"],
    [/iPad/, "iPad"],
    [/Android/, "Android"],
    [/Macintosh|Mac OS X/, "Mac"],
    [/Windows/, "Windows"],
    [/Linux/, "Linux"],
  ].find(([re]) => (re as RegExp).test(ua))?.[1] as string | undefined;
  return { ...(device ? { device } : {}), ...(s.ipAddress ? { ip: maskIp(s.ipAddress) } : {}) };
}

/** 93.41.12.7 → 93.41.x.x; 2001:db8:1:2::5 → 2001:db8:…  */
export function maskIp(raw: string): string {
  const ip = raw.replace(/^::ffff:/i, "");
  if (ip.includes(".") && !ip.includes(":")) return `${ip.split(".").slice(0, 2).join(".")}.x.x`;
  return `${ip.split(":").slice(0, 2).join(":")}:…`;
}

/** For pages and layouts: no context, redirect to sign-in or onboarding. */
export async function getServiceContext(): Promise<ServiceContext> {
  const r = await read();
  if (r.ok) return r.ctx;
  // getLocale only here: it reads the route's root params, which server actions do not have.
  return redirect({ href: r.reason === "signed-out" ? "/sign-in" : "/onboarding", locale: await getLocale() });
}

/** For server actions: no context, a typed refusal. */
export async function requireServiceContext(): Promise<ServiceContext> {
  const r = await read();
  if (r.ok) return r.ctx;
  throw new ServiceError("forbidden", r.reason);
}

/** Board Z13: the support access this request runs in, or null for a person's own session. */
export async function getImpersonation(): Promise<Impersonation | null> {
  const r = await read();
  return r.ok ? r.impersonation : null;
}
