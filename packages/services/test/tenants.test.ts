// Tenant console (F2.12, boards P1-P2) and per-tenant functions (F2.10).
import { schema, withTenant } from "@cpq-platform/db";
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { capabilityService, resolveCapabilities } from "../src/capabilities.ts";
import { noticeMail } from "../src/notice-mails.ts";
import type { PlatformContext } from "../src/platform.ts";
import { tenantService, tenantStanding } from "../src/tenants.ts";
import { publishedDoor } from "./fixtures.ts";
import { code, setup } from "./harness.ts";

const owner: PlatformContext = { userId: "op-luca", role: "platform-owner" };
const support: PlatformContext = { userId: "op-anna", role: "support" };
const viewer: PlatformContext = { userId: "op-vera", role: "platform-viewer" };
const tenantUser: PlatformContext = { userId: "u-marco", role: "user" };
const NOW = new Date(Date.UTC(2026, 11, 22, 12));

async function seeded() {
  const db = await setup();
  await db.insert(schema.user).values([
    { id: "op-luca", name: "luca", email: "luca@example.test", role: "platform-owner" },
    { id: "u-marco", name: "Marco Bianchi", email: "marco@example.test", role: "user" },
    { id: "u-sara", name: "Sara Russo", email: "sara@example.test", role: "user" },
  ]);
  await db.insert(schema.organization).values([
    { id: "org-a", name: "Aurora Tende e Pergole", slug: "aurora-tende", createdAt: NOW },
    { id: "org-b", name: "Vetreria Bassi", slug: "vetreria-bassi", createdAt: NOW },
  ]);
  await db.insert(schema.member).values([
    { id: "m1", organizationId: "org-a", userId: "u-marco", role: "owner", createdAt: NOW },
    { id: "m2", organizationId: "org-a", userId: "u-sara", role: "sales", createdAt: NOW },
  ]);
  return db;
}

describe("capabilities (F2.10)", () => {
  it("gives a tenant with no choice the defaults, and a function that requires another follows it", () => {
    const by = (s: ReturnType<typeof resolveCapabilities>) => Object.fromEntries(s.map((c) => [c.key, c.enabled]));
    expect(by(resolveCapabilities({}))).toEqual({
      cpq: true,
      eve: true,
      widget: true,
      api: true,
      sdk: false,
      mcp: false,
    });
    const noApi = resolveCapabilities({ sdk: true, api: false });
    expect(by(noApi).sdk).toBe(false);
    expect(noApi.find((c) => c.key === "sdk")).toMatchObject({ chosen: true, enabled: false, missing: ["api"] });
  });

  it("lets only an operator who may change functions switch one, and records it in both registers", async () => {
    const db = await seeded();
    expect(await code(capabilityService.set(db, support, "org-a", "eve", false, NOW))).toBe("forbidden");
    expect(await code(capabilityService.set(db, tenantUser, "org-a", "eve", false, NOW))).toBe("forbidden");
    expect(await code(capabilityService.set(db, owner, "org-a", "bitcoin", true, NOW))).toBe("invalid");
    expect(await code(capabilityService.set(db, owner, "org-zz", "eve", false, NOW))).toBe("not_found");

    const after = await capabilityService.set(db, owner, "org-a", "eve", false, NOW);
    expect(after.find((c) => c.key === "eve")).toMatchObject({ enabled: false, byDefault: false });
    expect(await capabilityService.enabled(db, "org-a", "eve")).toBe(false);
    expect(await capabilityService.enabled(db, "org-b", "eve")).toBe(true);

    const platform = await db.select().from(schema.platformAuditLog);
    expect(platform.map((r) => [r.action, r.touchedOrganizationId, r.details])).toEqual([
      ["capability.update", "org-a", { capability: "eve", enabled: false }],
    ]);
    const tenant = await withTenant(db, { organizationId: "org-a" }, (tx) => tx.select().from(schema.auditLog));
    expect(tenant.map((r) => [r.action, r.channel, r.actorId])).toEqual([
      ["capability.changed", "platform", "op-luca"],
    ]);

    // The same choice again changes nothing and records nothing.
    await capabilityService.set(db, owner, "org-a", "eve", false, NOW);
    expect(await db.select().from(schema.platformAuditLog)).toHaveLength(1);
  });

  it("refuses the work server-side when the function is off, naming it", async () => {
    const db = await seeded();
    await capabilityService.set(db, owner, "org-a", "widget", false, NOW);
    const err = await capabilityService.require(db, "org-a", "widget").catch((e) => e);
    expect(err).toMatchObject({ code: "forbidden", details: { capability: "widget" } });
    await expect(capabilityService.require(db, "org-b", "widget")).resolves.toBeUndefined();
  });

  it("does not let a tenant switch its own functions, even writing the table directly", async () => {
    const db = await seeded();
    await expect(
      withTenant(db, { organizationId: "org-a" }, (tx) =>
        tx.insert(schema.organizationCapabilities).values({
          organizationId: "org-a",
          capability: "mcp",
          enabled: true,
          updatedBy: "u-marco",
        }),
      ),
    ).rejects.toThrow();
  });
});

describe("tenants (F2.12)", () => {
  it("lists every tenant with plan, status, members and published products, for any operator who may read", async () => {
    const db = await seeded();
    expect(await code(tenantService.list(db, tenantUser))).toBe("forbidden");
    const { rows, counts } = await tenantService.list(db, viewer, { now: NOW });
    expect(rows.map((r) => [r.name, r.plan, r.status, r.members, r.products, r.packs])).toEqual([
      ["Aurora Tende e Pergole", "starter", "active", 2, 0, []],
      ["Vetreria Bassi", "starter", "active", 0, 0, []],
    ]);
    expect(counts).toMatchObject({ all: 2, active: 2, trial: 0, suspended: 0, users: 3, products: 0 });
    expect((await tenantService.list(db, viewer, { query: "vetr" })).rows.map((r) => r.id)).toEqual(["org-b"]);
  });

  it("counts a tenant's published products and its last activity from its register", async () => {
    const db = await seeded();
    await publishedDoor(db);
    const { rows, counts } = await tenantService.list(db, viewer, { now: NOW });
    const a = rows.find((r) => r.id === "org-a");
    expect(a?.products).toBe(1);
    expect(a?.lastActivityAt).toBeInstanceOf(Date);
    expect(rows.find((r) => r.id === "org-b")?.lastActivityAt).toBeNull();
    expect(counts.products).toBe(1);
  });

  it("moves a tenant to a trial, then suspends it with a reason the customer reads", async () => {
    const db = await seeded();
    const trialEnds = new Date(Date.UTC(2027, 0, 5));
    expect(await code(tenantService.update(db, owner, "org-b", { status: "trial" }, NOW))).toBe("invalid");
    const trial = await tenantService.update(
      db,
      owner,
      "org-b",
      { plan: "professional", status: "trial", trialEndsAt: trialEnds },
      NOW,
    );
    expect(trial).toMatchObject({ plan: "professional", status: "trial", trialEndsAt: trialEnds });
    expect((await tenantService.list(db, owner, { filter: "trial", now: NOW })).rows.map((r) => r.id)).toEqual([
      "org-b",
    ]);

    expect(await code(tenantService.update(db, owner, "org-b", { status: "suspended" }, NOW))).toBe("invalid");
    expect(await code(tenantService.update(db, support, "org-b", { status: "suspended", reason: "x" }, NOW))).toBe(
      "forbidden",
    );
    await tenantService.update(db, owner, "org-b", { status: "suspended", reason: "Fatture non pagate" }, NOW);
    expect(await tenantStanding(db, "org-b", NOW)).toEqual({
      status: "suspended",
      reason: "Fatture non pagate",
      trialEndsAt: null,
      packId: null,
    });
    expect(await tenantStanding(db, "org-a", NOW)).toEqual({
      status: "active",
      reason: null,
      trialEndsAt: null,
      packId: null,
    });

    const platform = await db
      .select()
      .from(schema.platformAuditLog)
      .where(eq(schema.platformAuditLog.touchedOrganizationId, "org-b"));
    expect(platform.map((r) => [r.action, r.reason])).toEqual([
      ["tenant.update", null],
      ["tenant.update", "Fatture non pagate"],
    ]);
  });

  it("reads a trial whose end has passed as active", async () => {
    const db = await seeded();
    await tenantService.update(
      db,
      owner,
      "org-a",
      { status: "trial", trialEndsAt: new Date(Date.UTC(2026, 11, 23)) },
      NOW,
    );
    expect((await tenantStanding(db, "org-a", NOW)).status).toBe("trial");
    expect((await tenantStanding(db, "org-a", new Date(Date.UTC(2026, 11, 24)))).status).toBe("active");
  });

  it("shows one tenant with its functions and people", async () => {
    const db = await seeded();
    const t = await tenantService.get(db, support, "org-a", NOW);
    expect(t.people.map((p) => [p.name, p.role])).toEqual([
      ["Marco Bianchi", "owner"],
      ["Sara Russo", "sales"],
    ]);
    expect(t.capabilities.map((c) => c.key)).toEqual(["cpq", "eve", "widget", "api", "sdk", "mcp"]);
    expect(await code(tenantService.get(db, support, "org-zz"))).toBe("not_found");
  });

  it("welcomes the first owner of a tenant an operator made, with its pack (board M10)", async () => {
    const db = await seeded();
    const { organizationId } = await tenantService.create(
      db,
      owner,
      {
        name: "Serramenti Ferri",
        slug: "serramenti-ferri",
        ownerEmail: "sara@example.test",
        plan: "professional",
        packId: "serramenti",
        trial: true,
      },
      { inviteDays: 7, packIds: ["serramenti"], now: NOW },
    );
    const joined = { kind: "owner_joined", userId: "u-sara" } as const;
    await db
      .insert(schema.member)
      .values({ id: "m9", organizationId, userId: "u-sara", role: "owner", createdAt: NOW });
    expect(await noticeMail(db, organizationId, joined)).toMatchObject({
      organizationName: "Serramenti Ferri",
      pack: expect.stringMatching(/serramenti/i),
      recipients: [{ email: "sara@example.test" }],
    });
    // A second owner, or an organization someone made on their own: nothing is new.
    await db
      .insert(schema.member)
      .values({ id: "m10", organizationId, userId: "u-marco", role: "owner", createdAt: NOW });
    expect(await noticeMail(db, organizationId, { ...joined, userId: "u-marco" })).toBeNull();
    expect(await noticeMail(db, "org-b", joined)).toBeNull();
  });

  it("creates a tenant on trial with its profile and the owner's invitation (P3)", async () => {
    const db = await seeded();
    const input = {
      name: "Serramenti Ferri S.r.l.",
      slug: "serramenti-ferri",
      ownerEmail: "Anna@Example.test",
      plan: "professional",
      packId: "serramenti",
      trial: true,
    };
    const opts = { inviteDays: 7, packIds: ["serramenti", "tende-pergole"], now: NOW };
    expect(await code(tenantService.create(db, support, input, opts))).toBe("forbidden");
    expect(await code(tenantService.create(db, owner, { ...input, slug: "aurora-tende" }, opts))).toBe("conflict");
    expect(await code(tenantService.create(db, owner, { ...input, slug: "No Spaces" }, opts))).toBe("invalid");
    expect(await code(tenantService.create(db, owner, { ...input, ownerEmail: "anna" }, opts))).toBe("invalid");
    expect(await code(tenantService.create(db, owner, { ...input, packId: "biciclette" }, opts))).toBe("invalid");

    const made = await tenantService.create(db, owner, input, opts);
    expect(made.expiresAt).toEqual(new Date(NOW.getTime() + 7 * 86_400_000));
    const t = await tenantService.get(db, owner, made.organizationId, NOW);
    expect(t).toMatchObject({ name: "Serramenti Ferri S.r.l.", plan: "professional", status: "trial", members: 0 });
    expect(t.trialEndsAt).toEqual(new Date(NOW.getTime() + 30 * 86_400_000));
    expect((await tenantStanding(db, made.organizationId, NOW)).packId).toBe("serramenti");
    // Board P25: the trial's length and the functions a new tenant starts with come from the platform's settings.
    const other = await tenantService.create(
      db,
      owner,
      { ...input, slug: "ferri-due" },
      {
        ...opts,
        trialDays: 14,
        // CPQ on is the default: nothing to keep for it.
        capabilities: { mcp: true, eve: false, cpq: true },
      },
    );
    expect((await tenantService.get(db, owner, other.organizationId, NOW)).trialEndsAt).toEqual(
      new Date(NOW.getTime() + 14 * 86_400_000),
    );
    const caps = await db
      .select()
      .from(schema.organizationCapabilities)
      .where(eq(schema.organizationCapabilities.organizationId, other.organizationId));
    expect(Object.fromEntries(caps.map((c) => [c.capability, c.enabled]))).toEqual({ mcp: true, eve: false });
    const [inv] = await db.select().from(schema.invitation).where(eq(schema.invitation.id, made.invitationId));
    expect(inv).toMatchObject({ email: "anna@example.test", role: "owner", status: "pending", inviterId: "op-luca" });
    const platform = await db
      .select()
      .from(schema.platformAuditLog)
      .where(eq(schema.platformAuditLog.touchedOrganizationId, made.organizationId));
    expect(platform.map((r) => r.action)).toEqual(["tenant.create"]);
  });
});
