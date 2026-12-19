import { type Db, type TenantContext, withTenant } from "../client.ts";
import { workspaces } from "../schema/workspaces.ts";

// Repositories take the tenant context, never a raw tenant filter from the caller:
// the row filter is the database's (RLS), the context is the session's.
export const workspaceRepository = {
  list: (db: Db, ctx: TenantContext) => withTenant(db, ctx, (tx) => tx.select().from(workspaces)),
  create: (db: Db, ctx: TenantContext, p: { name: string }) =>
    withTenant(db, ctx, (tx) =>
      tx.insert(workspaces).values({ name: p.name, organizationId: ctx.organizationId }).returning(),
    ),
};
