import { isOrgRole } from "@cpq-platform/auth/permissions";
import { capabilityService, eveBudgetService } from "@cpq-platform/services";
import { getAuth } from "@/lib/server/auth";
import { getDb } from "@/lib/server/db";

/**
 * Who is asking eve (agent/lib/session.ts): the agent forwards the browser's cookie and the app answers with the
 * person, their company and their role, as it reads them for its own pages. It tells a caller only about their own
 * session, never more than /api/auth/get-session already does, and nothing is cached.
 */
export async function GET(request: Request) {
  const auth = getAuth();
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) return answer({ session: null });
  const organizationId = session.session.activeOrganizationId;
  if (!organizationId) return answer({ refused: "no-organization" });
  // Board P19: an operator inside the account. eve is not part of support access.
  if ((session.session as { impersonatedBy?: string | null }).impersonatedBy)
    return answer({ refused: "support-access" });
  const member = await auth.api.getActiveMember({ headers: request.headers });
  const role = member?.role.split(",")[0]?.trim() ?? "";
  if (!member || !isOrgRole(role)) return answer({ refused: "no-organization" });
  // F2.10: eve is a function of the tenant, off for a suspended one like every other.
  if (!(await capabilityService.enabled(getDb(), organizationId, "eve"))) return answer({ refused: "eve-off" });
  // Board P24: this month's budget is spent, and the platform chose that eve stops.
  if ((await eveBudgetService.of(getDb(), organizationId)).stopped) return answer({ refused: "budget" });
  return answer({ session: { userId: session.user.id, organizationId, role } });
}

function answer(body: unknown) {
  return Response.json(body, { headers: { "cache-control": "no-store" } });
}
