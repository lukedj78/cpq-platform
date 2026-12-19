/**
 * Organization roles (Fetta A step 1). One definition, read by Better Auth on the server, by the
 * auth client in the browser, and by the services for every domain action.
 *
 * owner, admin: everything. modeler: builds and publishes models, cannot approve them.
 * sales (commerciale): reads published models and makes quotes.
 */
import { createAccessControl } from "better-auth/plugins/access";
import { adminAc, defaultStatements, ownerAc } from "better-auth/plugins/organization/access";

export const statements = {
  ...defaultStatements,
  model: ["read", "edit", "approve", "publish"],
  quote: ["create"],
} as const;

export const ac = createAccessControl(statements);

export const roles = {
  owner: ac.newRole({ ...ownerAc.statements, model: ["read", "edit", "approve", "publish"], quote: ["create"] }),
  admin: ac.newRole({ ...adminAc.statements, model: ["read", "edit", "approve", "publish"], quote: ["create"] }),
  modeler: ac.newRole({ model: ["read", "edit", "publish"] }),
  sales: ac.newRole({ model: ["read"], quote: ["create"] }),
};

export type OrgRole = keyof typeof roles;
export const orgRoles = Object.keys(roles) as OrgRole[];
export const isOrgRole = (r: string): r is OrgRole => r in roles;
