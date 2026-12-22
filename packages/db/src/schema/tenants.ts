import { boolean, pgTable, primaryKey, text, timestamp } from "drizzle-orm/pg-core";
import { organization } from "./auth.ts";

/*
 * The platform's view of a tenant (boards P1-P3; migrations/0035_tenants.sql). Written only by the console, outside
 * any tenant; a tenant reads its own row. No row means an active tenant on the starter plan.
 */
export type TenantPlan = "starter" | "professional" | "enterprise";
export type TenantStatus = "trial" | "active" | "suspended";

export const tenantProfiles = pgTable("tenant_profiles", {
  organizationId: text("organization_id")
    .primaryKey()
    .references(() => organization.id, { onDelete: "cascade" }),
  plan: text("plan").$type<TenantPlan>().notNull().default("starter"),
  status: text("status").$type<TenantStatus>().notNull().default("active"),
  trialEndsAt: timestamp("trial_ends_at", { withTimezone: true }),
  suspendedReason: text("suspended_reason"),
  region: text("region").notNull().default("eu-central"),
  /** The industry pack chosen for the tenant at creation (board P3), offered first at onboarding. */
  packId: text("pack_id"),
  updatedBy: text("updated_by").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

/*
 * A platform function switched on or off for one organization (F2.10). The functions and their defaults are in
 * the code (packages/services/src/capabilities.ts); a row is the platform's choice for that tenant.
 */
export const organizationCapabilities = pgTable(
  "organization_capabilities",
  {
    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    capability: text("capability").notNull(),
    enabled: boolean("enabled").notNull(),
    updatedBy: text("updated_by").notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.organizationId, t.capability] })],
);
