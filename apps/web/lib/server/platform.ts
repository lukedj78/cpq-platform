import "server-only";
import { operatorRoles } from "@cpq-platform/auth/permissions";
import { type PlatformContext, ServiceError } from "@cpq-platform/services";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { getLocale } from "next-intl/server";
import { cache } from "react";
import { redirect } from "@/i18n/navigation";
import { getAuth } from "./auth";

/** Whether a user's platform role opens the console: the app's account menu shows the way there. */
export const operator = (role: string | null | undefined) =>
  (role ?? "").split(",").some((r) => (operatorRoles as string[]).includes(r.trim()));

/** The signed-in user and their platform role, read once per request from the session, never from input. */
const read = cache(async () => {
  const requestHeaders = await headers();
  const session = await getAuth().api.getSession({ headers: requestHeaders });
  if (!session) return null;
  const role = (session.user as { role?: string | null }).role ?? null;
  return { userId: session.user.id, role, name: session.user.name, email: session.user.email };
});

/**
 * For the console's pages and layout: signed out goes to sign-in; signed in without a platform role
 * gets a 404, so the console's existence is not advertised to tenant users.
 */
export async function getPlatformContext(): Promise<PlatformContext & { name: string; email: string }> {
  const r = await read();
  if (!r) return redirect({ href: "/sign-in", locale: await getLocale() });
  if (!operator(r.role)) notFound();
  return r;
}

/** For the console's server actions: no session or no platform role is refused, never redirected. */
export async function requirePlatformContext(): Promise<PlatformContext & { name: string; email: string }> {
  const r = await read();
  if (!r || !operator(r.role)) throw new ServiceError("forbidden", "a platform role is required");
  return r;
}
