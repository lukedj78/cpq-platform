import "server-only";
import { isOrgRole } from "@cpq-platform/auth/permissions";
import type { ServiceContext } from "@cpq-platform/services";
import { headers } from "next/headers";
import { getLocale } from "next-intl/server";
import { cache } from "react";
import { redirect } from "@/i18n/navigation";
import { getAuth } from "./auth";

/**
 * The signed-in user, their active organization and their role in it, read once per request.
 * Tenant and role come from the session and the membership row, never from the request.
 */
export const getServiceContext = cache(async (): Promise<ServiceContext> => {
  const requestHeaders = await headers(); // first: makes the route dynamic before the database is touched
  const auth = getAuth();
  const locale = await getLocale();
  const session = await auth.api.getSession({ headers: requestHeaders });
  if (!session) return redirect({ href: "/sign-in", locale });
  const organizationId = session.session.activeOrganizationId;
  if (!organizationId) return redirect({ href: "/onboarding", locale });
  const member = await auth.api.getActiveMember({ headers: requestHeaders });
  const role = member?.role.split(",")[0]?.trim() ?? "";
  if (!member || !isOrgRole(role)) return redirect({ href: "/onboarding", locale });
  return { organizationId, userId: session.user.id, role, channel: "ui" };
});
