// Platform console (F2.12, board P16): operators see every tenant's users; nobody else does.
import { schema, withTenant } from "@cpq-platform/db";
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { onNoticeEvent } from "../src/notice-events.ts";
import { noticeMail } from "../src/notice-mails.ts";
import { type PlatformContext, platformUserService as users } from "../src/platform.ts";
import {
  platformAuditService as audit,
  platformImpersonationService as imp,
  platformSupportService,
  ticketOf,
} from "../src/platform-audit.ts";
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

  it("counts the people holding each platform role (board P20)", async () => {
    const db = await seeded();
    expect(await users.roleCounts(db, owner)).toEqual({ "platform-owner": 1, support: 1 });
    await expect(users.roleCounts(db, tenantUser)).rejects.toMatchObject({ code: "forbidden" });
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

  it("shows one person with tenants, passkeys and live sessions", async () => {
    const db = await seeded();
    const now = new Date(Date.UTC(2026, 11, 20, 12));
    const marco = await users.get(db, support, "u-marco", now);
    expect(marco).toMatchObject({ name: "Marco Bianchi", platformRole: null, banned: false, passkeys: ["Passkey 1"] });
    expect(marco.tenants).toMatchObject([{ id: "org-a", name: "Aurora Tende e Pergole", role: "modeler" }]);
    expect(marco.sessions.map((s) => s.id)).toEqual(["s1", "s2"]);
    expect(await code(users.get(db, tenantUser, "u-marco"))).toBe("forbidden");
    expect(await code(users.get(db, owner, "nessuno"))).toBe("not_found");
  });

  it("blocks with a reason and closes every session; lifts the block", async () => {
    const db = await seeded();
    const now = new Date(Date.UTC(2026, 11, 20, 12));
    expect(await code(users.ban(db, support, "u-marco", { reason: " " }))).toBe("invalid");
    expect(await code(users.ban(db, support, "op-luca", { reason: "x" }))).toBe("forbidden");
    expect(await code(users.ban(db, support, "op-anna", { reason: "x" }))).toBe("conflict");
    await users.ban(db, support, "u-marco", { reason: "Accessi sospetti", days: 7 }, now);
    const banned = await users.get(db, owner, "u-marco", now);
    expect(banned).toMatchObject({ banned: true, banReason: "Accessi sospetti", sessions: [] });
    expect(banned.banExpires?.toISOString()).toBe("2026-12-27T12:00:00.000Z");
    await users.unban(db, support, "u-marco");
    expect(await users.get(db, owner, "u-marco", now)).toMatchObject({
      banned: false,
      banReason: null,
      banExpires: null,
    });
  });

  it("closes one session or all of them", async () => {
    const db = await seeded();
    const now = new Date(Date.UTC(2026, 11, 20, 12));
    expect(await users.revokeSessions(db, support, "u-marco", "s2")).toBe(1);
    expect(await code(users.revokeSessions(db, support, "u-marco", "s3"))).toBe("not_found");
    expect((await users.get(db, owner, "u-marco", now)).sessions.map((s) => s.id)).toEqual(["s1"]);
    expect(await users.revokeSessions(db, support, "u-marco")).toBe(1);
    expect(await code(users.revokeSessions(db, { userId: "x", role: "platform-viewer" }, "u-marco"))).toBe("forbidden");
  });

  it("gives and takes platform roles, keeping one owner", async () => {
    const db = await seeded();
    expect(await code(users.setRole(db, support, "u-marco", "support"))).toBe("forbidden");
    await users.setRole(db, owner, "u-marco", "support");
    expect((await users.get(db, owner, "u-marco")).platformRole).toBe("support");
    await users.setRole(db, owner, "u-marco", null);
    expect((await users.get(db, owner, "u-marco")).platformRole).toBe(null);
    expect(await code(users.setRole(db, owner, "op-luca", null))).toBe("conflict");
    expect(await code(users.setRole(db, owner, "u-marco", "boss" as never))).toBe("invalid");
  });
});

describe("support access and the platform's register (P19, Z13)", () => {
  const now = new Date(Date.UTC(2026, 11, 20, 10));
  const read = { reason: "Ticket #491: Marco non vede la bozza #14 di PB-300", minutes: 30, mode: "read" as const };
  const opens = (db: Awaited<ReturnType<typeof seeded>>, id: string) => async () => {
    await db
      .insert(schema.session)
      .values({ id, token: `t-${id}`, userId: "u-marco", expiresAt: new Date(now.getTime() + 3_600_000) });
    return { sessionId: id };
  };

  it("opens a timed session in the person's tenant and records who, why and how", async () => {
    const db = await seeded();
    const started = await imp.start(db, support, "u-marco", read, opens(db, "imp1"), now);
    expect(started).toMatchObject({ userId: "u-marco", organizationId: "org-a", mode: "read" });
    expect(started.expiresAt.toISOString()).toBe("2026-12-20T10:30:00.000Z");
    const [s] = await db.select().from(schema.session).where(eqId("imp1"));
    expect(s).toMatchObject({ impersonatedBy: "op-anna", activeOrganizationId: "org-a" });
    expect(await imp.current(db, "imp1")).toMatchObject({ operatorId: "op-anna", reason: read.reason, mode: "read" });
    expect(await imp.current(db, "s1")).toBeNull();
    await imp.end(db, started, new Date(now.getTime() + 60_000));
    const log = await audit.forUser(db, owner, "u-marco");
    expect(log.map((e) => e.action)).toEqual(["impersonation.end", "impersonation.start"]);
    expect(log[1]).toMatchObject({
      actorName: "anna.ops",
      reason: read.reason,
      details: { mode: "read", minutes: 30 },
    });
    const tenant = await withTenant(db, { organizationId: "org-a" }, (tx) =>
      tx.select().from(schema.auditLog).orderBy(schema.auditLog.at),
    );
    expect(tenant.map((e) => [e.action, e.channel, e.actorId, e.subjectId])).toEqual([
      ["impersonation.start", "platform", "op-anna", "u-marco"],
      ["impersonation.end", "platform", "op-anna", "u-marco"],
    ]);
    expect(tenant[0]?.details).toMatchObject({ reason: read.reason, mode: "read", minutes: 30 });
  });

  it("tells the tenant's owners, and only them (board M15)", async () => {
    const db = await seeded();
    await db.insert(schema.user).values({ id: "u-giulia", name: "Giulia Neri", email: "giulia@example.test" });
    await db
      .insert(schema.member)
      .values({ id: "m-giulia", organizationId: "org-a", userId: "u-giulia", role: "owner", createdAt: now });
    const told: Promise<unknown>[] = [];
    const stop = onNoticeEvent((organizationId, event) => told.push(noticeMail(db, organizationId, event)));
    await imp.start(db, support, "u-marco", read, opens(db, "imp1"), now);
    stop();
    const [mail] = await Promise.all(told);
    expect(mail).toMatchObject({
      kind: "support_access",
      reason: read.reason,
      minutes: 30,
      readOnly: true,
      at: now,
      recipients: [{ userId: "u-giulia" }],
    });
  });

  it("refuses without a reason, outside the durations, full access to support, operators and blocked people", async () => {
    const db = await seeded();
    const never = async () => {
      throw new Error("must not open a session");
    };
    expect(await code(imp.start(db, support, "u-marco", { ...read, reason: "  " }, never, now))).toBe("invalid");
    expect(await code(imp.start(db, support, "u-marco", { ...read, minutes: 120 }, never, now))).toBe("invalid");
    expect(await code(imp.start(db, support, "u-marco", { ...read, mode: "full" }, never, now))).toBe("forbidden");
    expect(await code(imp.start(db, owner, "op-anna", read, never, now))).toBe("forbidden");
    expect(await code(imp.start(db, owner, "u-paolo", read, never, now))).toBe("conflict");
    expect(await code(imp.start(db, tenantUser, "u-marco", read, never, now))).toBe("forbidden");
    expect(await code(audit.forUser(db, tenantUser, "u-marco"))).toBe("forbidden");
  });

  it("enters the tenant the console chose, only one the person is in, and lists the access (P2, P4)", async () => {
    const db = await seeded();
    expect(
      await code(imp.start(db, support, "u-marco", { ...read, organizationId: "org-b" }, opens(db, "imp3"), now)),
    ).toBe("invalid");
    const started = await imp.start(
      db,
      support,
      "u-marco",
      { ...read, organizationId: "org-a" },
      opens(db, "imp4"),
      now,
    );
    expect(started.organizationId).toBe("org-a");
    // The customer's register names whose account it was, with the reason.
    const [row] = await withTenant(db, { organizationId: "org-a" }, (tx) => tx.select().from(schema.auditLog));
    expect(row).toMatchObject({ action: "impersonation.start", subjectLabel: "Marco Bianchi" });
    expect(row?.details).toMatchObject({ reason: read.reason });
    const list = await platformSupportService.list(db, support);
    expect(list.map((r) => [r.operatorName, r.organizationName, r.reason, r.minutes, r.mode])).toEqual([
      ["anna.ops", "Aurora Tende e Pergole", read.reason, 30, "read"],
    ]);
    expect(await code(platformSupportService.list(db, tenantUser))).toBe("forbidden");
  });

  it("caps support access at the platform's setting (board P22)", async () => {
    const db = await seeded();
    await db.insert(schema.platformSettings).values({ section: "security", values: { supportMinutes: 15 } });
    const never = async () => {
      throw new Error("must not open a session");
    };
    expect(await code(imp.start(db, support, "u-marco", read, never, now))).toBe("invalid");
    const started = await imp.start(db, support, "u-marco", { ...read, minutes: 15 }, opens(db, "imp2"), now);
    expect(started.expiresAt.toISOString()).toBe("2026-12-20T10:15:00.000Z");
  });

  it("records blocks, role changes and closed sessions", async () => {
    const db = await seeded();
    await users.ban(db, owner, "u-marco", { reason: "Accessi sospetti" }, now);
    await users.unban(db, owner, "u-marco");
    await users.setRole(db, owner, "u-marco", "support");
    const log = await audit.forUser(db, support, "u-marco");
    expect(log.map((e) => e.action).sort()).toEqual(["user.ban", "user.role", "user.unban"]);
    expect(log.find((e) => e.action === "user.ban")?.reason).toBe("Accessi sospetti");
  });

  it("reads the ticket a reason names", () => {
    expect(ticketOf("Ticket #491: Marco non vede la bozza")).toBe("491");
    expect(ticketOf("ticket 12")).toBe("12");
    expect(ticketOf("Marco non vede la bozza")).toBeNull();
  });
});

function eqId(id: string) {
  return eq(schema.session.id, id);
}
