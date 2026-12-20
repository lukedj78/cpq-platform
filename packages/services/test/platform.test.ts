// Platform console (F2.12, board P16): operators see every tenant's users; nobody else does.
import { schema } from "@cpq-platform/db";
import { describe, expect, it } from "vitest";
import { type PlatformContext, platformUserService as users } from "../src/platform.ts";
import { code, setup } from "./harness.ts";

const owner: PlatformContext = { userId: "op-luca", role: "platform-owner" };
const support: PlatformContext = { userId: "op-anna", role: "support" };
const tenantUser: PlatformContext = { userId: "u-marco", role: "user" };

async function seeded() {
  const db = await setup();
  const at = (h: number) => new Date(Date.UTC(2026, 11, 20, h));
  await db.insert(schema.user).values([
    { id: "op-luca", name: "luca", email: "luca@example.test", role: "platform-owner" },
    { id: "op-anna", name: "anna.ops", email: "anna.ops@example.test", role: "support" },
    { id: "u-marco", name: "Marco Bianchi", email: "marco@auroratende.it", role: "user" },
    { id: "u-paolo", name: "Paolo Ricci", email: "paolo@arredoricci.it", banned: true, banReason: "test" },
  ]);
  await db.insert(schema.organization).values([
    { id: "org-a", name: "Aurora Tende e Pergole", slug: "aurora", createdAt: at(1) },
    { id: "org-b", name: "Arredo Ricci", slug: "ricci", createdAt: at(1) },
  ]);
  await db.insert(schema.member).values([
    { id: "m1", organizationId: "org-a", userId: "u-marco", role: "modeler", createdAt: at(2) },
    { id: "m2", organizationId: "org-b", userId: "u-paolo", role: "owner", createdAt: at(2) },
  ]);
  await db.insert(schema.session).values([
    { id: "s1", token: "t1", userId: "u-marco", expiresAt: at(30), updatedAt: at(9) },
    { id: "s2", token: "t2", userId: "u-marco", expiresAt: at(30), updatedAt: at(5) },
    { id: "s3", token: "t3", userId: "op-luca", expiresAt: at(30), updatedAt: at(10) },
  ]);
  await db.insert(schema.passkey).values([
    {
      id: "p1",
      userId: "u-marco",
      publicKey: "k",
      credentialID: "c1",
      counter: 0,
      deviceType: "multiDevice",
      backedUp: true,
    },
  ]);
  return db;
}

describe("platform users", () => {
  it("lists every tenant's users with tenants, passkeys and last activity", async () => {
    const db = await seeded();
    const rows = await users.list(db, support);
    expect(rows.map((r) => r.name)).toEqual(["luca", "Marco Bianchi", "anna.ops", "Paolo Ricci"]);
    const marco = rows.find((r) => r.id === "u-marco");
    expect(marco).toMatchObject({
      platformRole: null,
      banned: false,
      passkeys: 1,
      tenants: [{ id: "org-a", name: "Aurora Tende e Pergole", role: "modeler" }],
    });
    expect(marco?.lastSeenAt?.toISOString()).toBe("2026-12-20T09:00:00.000Z");
    expect(rows.find((r) => r.id === "op-luca")?.platformRole).toBe("platform-owner");
  });

  it("filters by text, operators, banned and tenant", async () => {
    const db = await seeded();
    expect((await users.list(db, owner, { query: "AURORATENDE" })).map((r) => r.id)).toEqual(["u-marco"]);
    expect((await users.list(db, owner, { filter: "operators" })).map((r) => r.id).sort()).toEqual([
      "op-anna",
      "op-luca",
    ]);
    expect((await users.list(db, owner, { filter: "banned" })).map((r) => r.id)).toEqual(["u-paolo"]);
    expect((await users.list(db, owner, { organizationId: "org-b" })).map((r) => r.id)).toEqual(["u-paolo"]);
    expect(await users.list(db, owner, { query: "nessuno" })).toEqual([]);
  });

  it("counts users, tenants, operators, banned and live sessions", async () => {
    const db = await seeded();
    expect(await users.counts(db, owner, new Date(Date.UTC(2026, 11, 20, 12)))).toEqual({
      users: 4,
      tenants: 2,
      operators: 2,
      banned: 1,
      activeSessions: 3,
    });
  });

  it("refuses anyone without a platform role", async () => {
    const db = await seeded();
    expect(await code(users.list(db, tenantUser))).toBe("forbidden");
    expect(await code(users.counts(db, { userId: "x", role: null }))).toBe("forbidden");
  });
});
