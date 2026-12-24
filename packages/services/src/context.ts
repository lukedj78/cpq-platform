/**
 * Who is acting, in which tenant, with which role. Built by the app from the Better Auth session
 * (active organization + membership), never from request input.
 */
import { type OrgRole, roles } from "@cpq-platform/auth/permissions";

export type Role = OrgRole;
export type Channel = "ui" | "eve" | "mcp" | "api";

export interface ServiceContext {
  organizationId: string;
  userId: string;
  role: Role;
  /** Where the request comes from (ADR 0004): recorded on every model command. */
  channel: Channel;
  /** An operator's read-only support access (board P19): reads only, whatever the role. */
  readOnly?: boolean;
  /** Where the person is (board C29): the session's device and its address, masked. Written on audit entries. */
  source?: { device?: string; ip?: string };
}

export type Permission =
  | "model:edit"
  | "model:approve"
  | "model:publish"
  | "model:read"
  | "quote:read"
  | "quote:create"
  | "widget:manage"
  | "apiKey:manage"
  | "webhook:manage"
  | "brand:manage"
  | "ai:manage"
  | "audit:read"
  | "organization:update";

/** Same role definitions Better Auth enforces on members and invitations (packages/auth/src/permissions.ts). */
export const can = (ctx: Pick<ServiceContext, "role" | "readOnly">, p: Permission) => {
  const [resource, action] = p.split(":") as [
    "model" | "quote" | "widget" | "apiKey" | "webhook" | "brand" | "ai" | "audit" | "organization",
    string,
  ];
  if (ctx.readOnly && action !== "read") return false;
  return roles[ctx.role].authorize({ [resource]: [action] } as never).success;
};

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
