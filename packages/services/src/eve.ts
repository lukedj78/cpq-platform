/**
 * eve's side of the services (F4.1, ADR 0002): who a tool call acts for. The agent sends the person its session
 * belongs to; the role is read here, from the membership, never taken from the agent, and the call runs on the eve
 * channel, so every service applies its own permissions and the tenant's eve function.
 */
import { isOrgRole } from "@cpq-platform/auth/permissions";
import { type Db, schema } from "@cpq-platform/db";
import { and, eq } from "drizzle-orm";
import { capabilityService } from "./capabilities.ts";
import { type ServiceContext, ServiceError } from "./context.ts";

const { member, user } = schema;

export async function eveContext(db: Db, caller: { userId: string; organizationId: string }): Promise<ServiceContext> {
  const refused = new ServiceError("forbidden", "eve cannot act for this person");
  const [row] = await db
    .select({ role: member.role, banned: user.banned })
    .from(member)
    .innerJoin(user, eq(user.id, member.userId))
    .where(and(eq(member.userId, caller.userId), eq(member.organizationId, caller.organizationId)));
  const role = row?.role.split(",")[0]?.trim() ?? "";
  if (!row || row.banned || !isOrgRole(role)) throw refused;
  if (!(await capabilityService.enabled(db, caller.organizationId, "eve"))) throw refused;
  return { organizationId: caller.organizationId, userId: caller.userId, role, channel: "eve" };
}
