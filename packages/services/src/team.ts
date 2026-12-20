/**
 * The organization's people beyond what Better Auth's organization plugin returns: when each one was last seen
 * (board C2's "Ultimo accesso"), from their most recent session.
 */
import { type Db, schema } from "@cpq-platform/db";
import { inArray, max } from "drizzle-orm";
import type { ServiceContext } from "./context.ts";

export const teamService = {
  /** The last time each of these people used the app: their latest session's last refresh. */
  async lastActive(db: Db, _ctx: ServiceContext, userIds: string[]): Promise<Map<string, Date>> {
    if (userIds.length === 0) return new Map();
    const rows = await db
      .select({ userId: schema.session.userId, at: max(schema.session.updatedAt) })
      .from(schema.session)
      .where(inArray(schema.session.userId, userIds))
      .groupBy(schema.session.userId);
    return new Map(rows.flatMap((r) => (r.at ? [[r.userId, r.at] as const] : [])));
  },
};
