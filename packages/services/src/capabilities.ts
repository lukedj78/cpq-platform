/**
 * Capability (F2.10): a function of the platform switched on or off for one organization, never a part of the
 * product model and never read by the engine. The list and the defaults live here; organization_capabilities
 * (migration 0034) keeps only the platform's choice for a tenant. With no row a tenant gets the defaults, which are
 * what every tenant had before capabilities existed.
 */
import { type Db, schema, type Tx, withTenant } from "@cpq-platform/db";
import { eq } from "drizzle-orm";
import { recordAudit } from "./audit.ts";
import { ServiceError } from "./context.ts";
import { assertPlatform, type PlatformContext } from "./platform.ts";
import { platformAuditService } from "./platform-audit.ts";

const { organization, organizationCapabilities, tenantProfiles } = schema;

export const capabilityKeys = ["cpq", "eve", "widget", "api", "sdk", "mcp"] as const;
export type Capability = (typeof capabilityKeys)[number];

export interface CapabilityDefinition {
  key: Capability;
  /** On for a tenant the platform has not chosen for. */
  default: boolean;
  /** Works only while these are on too: switched off, they switch it off. */
  requires: Capability[];
}

/** Board P2 "Capability e limiti", in its order. */
export const capabilityRegistry: readonly CapabilityDefinition[] = [
  { key: "cpq", default: true, requires: [] },
  { key: "eve", default: true, requires: [] },
  { key: "widget", default: true, requires: [] },
  { key: "api", default: true, requires: [] },
  { key: "sdk", default: false, requires: ["api"] },
  { key: "mcp", default: false, requires: ["api"] },
];

export const isCapability = (key: string): key is Capability => (capabilityKeys as readonly string[]).includes(key);

export interface CapabilityState {
  key: Capability;
  /** What the platform chose, or the default. */
  chosen: boolean;
  /** Whether it works: chosen, and everything it requires works too. */
  enabled: boolean;
  /** True when no choice was saved for this tenant. */
  byDefault: boolean;
  /** Required functions that are off, which keep this one off. */
  missing: Capability[];
}

/** Chosen values plus defaults, then the requirements: a pure function, the same everywhere it is checked. */
export function resolveCapabilities(
  saved: Partial<Record<string, boolean>>,
  opts: { suspended?: boolean } = {},
): CapabilityState[] {
  const chosen = new Map(capabilityRegistry.map((d) => [d.key, saved[d.key] ?? d.default]));
  const works = (key: Capability, seen: Set<Capability> = new Set()): boolean => {
    if (opts.suspended || seen.has(key) || !chosen.get(key)) return false;
    const def = capabilityRegistry.find((d) => d.key === key);
    return (def?.requires ?? []).every((r) => works(r, new Set([...seen, key])));
  };
  return capabilityRegistry.map((d) => ({
    key: d.key,
    chosen: chosen.get(d.key) ?? d.default,
    enabled: works(d.key),
    byDefault: saved[d.key] === undefined,
    missing: d.requires.filter((r) => !works(r)),
  }));
}

/** The saved choices, and whether the tenant is suspended: a suspended tenant has no function on (board Z10). */
async function savedOf(db: Db | Tx, organizationId: string) {
  // One after the other: inside a transaction they share one connection.
  const rows = await db
    .select({ capability: organizationCapabilities.capability, enabled: organizationCapabilities.enabled })
    .from(organizationCapabilities)
    .where(eq(organizationCapabilities.organizationId, organizationId));
  const profile = await db
    .select({ status: tenantProfiles.status })
    .from(tenantProfiles)
    .where(eq(tenantProfiles.organizationId, organizationId));
  return {
    saved: Object.fromEntries(rows.map((r) => [r.capability, r.enabled])) as Partial<Record<string, boolean>>,
    suspended: profile[0]?.status === "suspended",
  };
}

export const capabilityService = {
  /**
   * The tenant's functions. Read inside the tenant (RLS shows its own rows) or from the console (every row).
   * Pass a transaction already scoped to the tenant to avoid a second one.
   */
  async of(db: Db | Tx, organizationId: string, opts: { scoped?: boolean } = {}): Promise<CapabilityState[]> {
    const { saved, suspended } = opts.scoped
      ? await savedOf(db, organizationId)
      : await withTenant(db as Db, { organizationId }, (tx) => savedOf(tx, organizationId));
    return resolveCapabilities(saved, { suspended });
  },

  /** Whether one function works for the tenant. */
  async enabled(db: Db | Tx, organizationId: string, key: Capability, opts: { scoped?: boolean } = {}) {
    return (await this.of(db, organizationId, opts)).find((c) => c.key === key)?.enabled ?? false;
  },

  /**
   * The server-side check (F2.10.2): UI actions, API and MCP call it before the work. Refuses with
   * `forbidden` and `{ capability }` in the details, so the caller can say which function is off.
   */
  async require(db: Db | Tx, organizationId: string, key: Capability, opts: { scoped?: boolean } = {}) {
    if (!(await this.enabled(db, organizationId, key, opts)))
      throw new ServiceError("forbidden", `capability ${key} is off for this organization`, { capability: key });
  },

  /**
   * Board P2: an operator switches a function on or off for a tenant. Recorded in the platform's register and in
   * the tenant's own, where the customer sees it. Returns the tenant's functions after the change.
   */
  async set(
    db: Db,
    ctx: PlatformContext,
    organizationId: string,
    key: string,
    enabled: boolean,
    now = new Date(),
  ): Promise<CapabilityState[]> {
    assertPlatform(ctx, { capability: ["update"] });
    if (!isCapability(key)) throw new ServiceError("invalid", `no capability ${key}`, { field: "capability" });
    const [org] = await db
      .select({ id: organization.id, name: organization.name })
      .from(organization)
      .where(eq(organization.id, organizationId));
    if (!org) throw new ServiceError("not_found", `no organization ${organizationId}`);
    const before = resolveCapabilities((await savedOf(db, organizationId)).saved).find((c) => c.key === key);
    if (before && !before.byDefault && before.chosen === enabled) return this.of(db, organizationId);

    await db
      .insert(organizationCapabilities)
      .values({ organizationId, capability: key, enabled, updatedBy: ctx.userId, updatedAt: now })
      .onConflictDoUpdate({
        target: [organizationCapabilities.organizationId, organizationCapabilities.capability],
        set: { enabled, updatedBy: ctx.userId, updatedAt: now },
      });
    await platformAuditService.record(
      db,
      { actorId: ctx.userId, action: "capability.update", organizationId, details: { capability: key, enabled } },
      now,
    );
    await withTenant(db, { organizationId }, (tx) =>
      recordAudit(
        tx,
        { organizationId, userId: ctx.userId, role: "sales", channel: "ui" },
        {
          action: "capability.changed",
          channel: "platform",
          subject: { type: "organization", id: organizationId, label: org.name },
          details: { capability: key, enabled },
        },
      ),
    );
    return this.of(db, organizationId);
  },
};

/** Every tenant's saved choices at once, for the console's list (board P1). Outside any tenant. */
export async function savedCapabilities(db: Db, organizationIds: string[]) {
  if (organizationIds.length === 0) return new Map<string, CapabilityState[]>();
  const rows = await db
    .select({
      organizationId: organizationCapabilities.organizationId,
      capability: organizationCapabilities.capability,
      enabled: organizationCapabilities.enabled,
    })
    .from(organizationCapabilities);
  const by = new Map<string, Partial<Record<string, boolean>>>();
  for (const r of rows) by.set(r.organizationId, { ...by.get(r.organizationId), [r.capability]: r.enabled });
  return new Map(organizationIds.map((id) => [id, resolveCapabilities(by.get(id) ?? {})]));
}
