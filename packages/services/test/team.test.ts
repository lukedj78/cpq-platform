// Boards C25 and C27: a colleague's page is for owners and admins of the same organization, and the organization
// changes hands in one step, never left without an owner.
import { type Db, schema } from "@cpq-platform/db";
import { eq } from "drizzle-orm";
import { beforeEach, expect, it } from "vitest";
import { type ServiceContext, teamService } from "../src/index.ts";
import { code, ctx, organizations, setup } from "./harness.ts";

let db: Db;
const luca = ctx("u-luca", "owner");
const giulia = ctx("u-giulia", "admin");

beforeEach(async () => {
  db = await setup();
  await organizations(db, "org-a", "org-b");
  const people = [
    ["u-luca", "org-a", "owner"],
    ["u-giulia", "org-a", "admin"],
    ["u-marco", "org-a", "modeler"],
    ["u-altro", "org-b", "owner"],
  ] as const;
  await db.insert(schema.user).values(people.map(([id]) => ({ id, name: id, email: `${id}@example.test` })));
  await db.insert(schema.member).values(
    people.map(([userId, organizationId, role]) => ({
      id: `m-${userId}`,
      userId,
      organizationId,
      role,
      createdAt: new Date(),
    })),
  );
  await db.insert(schema.session).values(
    people.map(([userId, activeOrganizationId]) => ({
      id: `s-${userId}`,
      token: userId,
      userId,
      activeOrganizationId,
      expiresAt: new Date(Date.now() + 3_600_000),
      updatedAt: new Date(),
    })),
  );
});

const roleOf = async (userId: string) =>
  (await db.select().from(schema.member).where(eq(schema.member.userId, userId)))[0]?.role;
const sessions = (userId: string) => db.select().from(schema.session).where(eq(schema.session.userId, userId));

it("shows a colleague to owners and admins only, never another organization's", async () => {
  expect(await teamService.get(db, giulia, "m-u-marco")).toMatchObject({ name: "u-marco", editable: true });
  expect(await teamService.get(db, giulia, "m-u-luca")).toMatchObject({ role: "owner", editable: false });
  expect(await teamService.get(db, luca, "m-u-luca")).toMatchObject({ editable: false });
  expect(await code(teamService.get(db, ctx("u-marco", "modeler"), "m-u-luca"))).toBe("forbidden");
  expect(await code(teamService.get(db, luca, "m-u-altro"))).toBe("not_found");
});

it("closes a colleague's sessions, not an owner's by an admin nor an operator's support access", async () => {
  await db.insert(schema.session).values({
    id: "s-op",
    token: "op",
    userId: "u-marco",
    impersonatedBy: "op",
    expiresAt: new Date(Date.now() + 3_600_000),
    updatedAt: new Date(),
  });
  await teamService.closeSessions(db, giulia, "m-u-marco");
  expect((await sessions("u-marco")).map((s) => s.id)).toEqual(["s-op"]);
  expect((await teamService.get(db, luca, "m-u-giulia")).activity.map((a) => a.action)).toEqual([
    "member.sessions_closed",
  ]);
  expect(await code(teamService.closeSessions(db, giulia, "m-u-luca"))).toBe("forbidden");
  expect(await code(teamService.closeSessions(db, luca, "m-u-altro"))).toBe("not_found");
  expect(await sessions("u-luca")).toHaveLength(1);
});

it("hands the organization to a member, who gave it staying as admin", async () => {
  const to = (who: ServiceContext, over = {}) =>
    teamService.transfer(db, who, { memberId: "m-u-giulia", stay: true, confirm: "org-a", ...over });
  expect(await code(to(giulia))).toBe("forbidden");
  expect(await code(to({ ...luca, readOnly: true }))).toBe("forbidden");
  expect(await code(to(luca, { confirm: "org-b" }))).toBe("invalid");
  expect(await code(to(luca, { memberId: "m-u-altro" }))).toBe("not_found");
  expect(await code(to(luca, { memberId: "m-u-luca" }))).toBe("invalid");
  expect([await roleOf("u-luca"), await roleOf("u-giulia")]).toEqual(["owner", "admin"]);

  await to(luca, { confirm: " Org-A " });
  expect([await roleOf("u-luca"), await roleOf("u-giulia")]).toEqual(["admin", "owner"]);
  // A page left open still says owner: the membership decides.
  expect(await code(to(luca, { memberId: "m-u-marco" }))).toBe("forbidden");
});

it("hands it over and leaves: the member goes, their session moves to another organization or to none", async () => {
  await teamService.transfer(db, luca, { memberId: "m-u-giulia", stay: false, confirm: "org-a" });
  expect([await roleOf("u-luca"), await roleOf("u-giulia")]).toEqual([undefined, "owner"]);
  expect((await sessions("u-luca"))[0]?.activeOrganizationId).toBeNull();
});
