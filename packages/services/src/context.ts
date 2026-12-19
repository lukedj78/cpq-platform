/**
 * Who is acting, in which tenant, with which role. Built by the app from the Better Auth session
 * (active organization + membership), never from request input.
 */
export type Role = "owner" | "admin" | "modeler" | "sales";
export type Channel = "ui" | "eve" | "mcp";

export interface ServiceContext {
  organizationId: string;
  userId: string;
  role: Role;
  /** Where the request comes from (ADR 0004): recorded on every model command. */
  channel: Channel;
}

export type Permission = "model:edit" | "model:approve" | "model:publish" | "model:read" | "quote:create";

const grants: Record<Role, readonly Permission[]> = {
  owner: ["model:read", "model:edit", "model:approve", "model:publish", "quote:create"],
  admin: ["model:read", "model:edit", "model:approve", "model:publish", "quote:create"],
  modeler: ["model:read", "model:edit", "model:publish"],
  sales: ["model:read", "quote:create"],
};

export const can = (ctx: Pick<ServiceContext, "role">, p: Permission) => grants[ctx.role].includes(p);

export class ServiceError extends Error {
  constructor(
    readonly code: "forbidden" | "not_found" | "conflict" | "invalid",
    message: string,
    readonly details?: unknown,
  ) {
    super(message);
  }
}

export function assertCan(ctx: ServiceContext, p: Permission) {
  if (!can(ctx, p)) throw new ServiceError("forbidden", `role ${ctx.role} cannot ${p}`);
}
