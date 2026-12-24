/**
 * Organization roles (Fetta A step 1). One definition, read by Better Auth on the server, by the
 * auth client in the browser, and by the services for every domain action.
 *
 * owner, admin: everything. modeler: builds and publishes models, cannot approve them.
 * sales (commerciale): reads published models and makes quotes.
 * quote:read (who makes quotes, and an operator's read-only support access): configurations, quotes, site requests.
 * widget:manage (owner, admin): Settings > Widget (C8).
 * apiKey:manage (owner, admin): Settings > API keys (C5).
 * webhook:manage (owner, admin): Settings > Webhooks (C6).
 * brand:manage (owner, admin): Settings > Brand (C38).
 * ai:manage (owner, admin): Settings > AI (C14), the organization's own provider key.
 */
import { createAccessControl } from "better-auth/plugins/access";
import { defaultStatements as adminStatements } from "better-auth/plugins/admin/access";
import { adminAc, defaultStatements, ownerAc } from "better-auth/plugins/organization/access";

export const statements = {
  ...defaultStatements,
  model: ["read", "edit", "approve", "publish"],
  quote: ["read", "create"],
  widget: ["manage"],
  apiKey: ["manage"],
  webhook: ["manage"],
  brand: ["manage"],
  ai: ["manage"],
  /** The activity register (boards C7, C29): owners and admins read it, nobody writes it by hand. */
  audit: ["read"],
} as const;

export const ac = createAccessControl(statements);

export const roles = {
  owner: ac.newRole({
    ...ownerAc.statements,
    model: ["read", "edit", "approve", "publish"],
    quote: ["read", "create"],
    widget: ["manage"],
    apiKey: ["manage"],
    webhook: ["manage"],
    brand: ["manage"],
    ai: ["manage"],
    audit: ["read"],
  }),
  admin: ac.newRole({
    ...adminAc.statements,
    model: ["read", "edit", "approve", "publish"],
    quote: ["read", "create"],
    widget: ["manage"],
    apiKey: ["manage"],
    webhook: ["manage"],
    brand: ["manage"],
    ai: ["manage"],
    audit: ["read"],
  }),
  modeler: ac.newRole({ model: ["read", "edit", "publish"] }),
  sales: ac.newRole({ model: ["read"], quote: ["read", "create"] }),
};

export type OrgRole = keyof typeof roles;
export const orgRoles = Object.keys(roles) as OrgRole[];
export const isOrgRole = (r: string): r is OrgRole => r in roles;

/**
 * Platform roles (F2.12, boards P10 and P20): what an operator may do in the console. Same access
 * control as the organization roles; Better Auth's admin plugin enforces `user` and `session` on its
 * own endpoints, the services check the rest. Everyone else has the default role `user`: no console.
 */
export const platformStatements = {
  ...adminStatements,
  tenant: ["read", "create", "update", "suspend"],
  capability: ["update"],
  pack: ["edit", "publish"],
  aiEval: ["run"],
  settings: ["read", "update"],
  operator: ["manage"],
  platformAudit: ["read", "export"],
} as const;

export const platformAc = createAccessControl(platformStatements);

const allUserActions = [...adminStatements.user];
const allSessionActions = [...adminStatements.session];

export const platformRoles = {
  user: platformAc.newRole({ user: [], session: [] }),
  "platform-owner": platformAc.newRole({
    user: allUserActions,
    session: allSessionActions,
    tenant: ["read", "create", "update", "suspend"],
    capability: ["update"],
    pack: ["edit", "publish"],
    aiEval: ["run"],
    settings: ["read", "update"],
    operator: ["manage"],
    platformAudit: ["read", "export"],
  }),
  "platform-admin": platformAc.newRole({
    user: ["create", "list", "get", "update", "ban", "impersonate"],
    session: allSessionActions,
    tenant: ["read", "create", "update", "suspend"],
    capability: ["update"],
    pack: ["edit", "publish"],
    aiEval: ["run"],
    settings: ["read", "update"],
    platformAudit: ["read", "export"],
  }),
  support: platformAc.newRole({
    user: ["list", "get", "ban", "impersonate"],
    session: ["list", "revoke"],
    tenant: ["read"],
    platformAudit: ["read"],
  }),
  "platform-viewer": platformAc.newRole({
    user: ["list", "get"],
    session: ["list"],
    tenant: ["read"],
    settings: ["read"],
    platformAudit: ["read"],
  }),
};

export type PlatformRole = keyof typeof platformRoles;
/** Roles that open the console: every platform role but the default one. */
export const operatorRoles = (Object.keys(platformRoles) as PlatformRole[]).filter((r) => r !== "user");
export const isPlatformRole = (r: string): r is PlatformRole => r in platformRoles;

/** True when a user's (comma-separated) platform role grants every listed permission. */
export function platformCan(
  role: string | null | undefined,
  permissions: { [K in keyof typeof platformStatements]?: (typeof platformStatements)[K][number][] },
): boolean {
  return (role ?? "user")
    .split(",")
    .some((r) => isPlatformRole(r) && platformRoles[r].authorize(permissions as never).success);
}

/**
 * Board P20's matrix: one row a permission an operator can hold, read from the roles above (never stored apart, so the
 * page cannot drift from what the server enforces). The roles are fixed here and change with a release.
 */
export const platformPermissionRows = [
  { key: "tenants", check: { tenant: ["read"] } },
  { key: "capabilities", check: { capability: ["update"] } },
  { key: "users", check: { user: ["list"] } },
  { key: "impersonate", check: { user: ["impersonate"] } },
  { key: "packs", check: { pack: ["edit", "publish"] } },
  { key: "aiEval", check: { aiEval: ["run"] } },
  { key: "settings", check: { settings: ["update"] } },
  { key: "operators", check: { operator: ["manage"] } },
  { key: "audit", check: { platformAudit: ["read"] } },
] as const satisfies readonly { key: string; check: Parameters<typeof platformCan>[1] }[];
