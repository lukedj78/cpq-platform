// Boards P8, P10 and P12: the platform's register read in pages, operators invited, emails logged.
import { schema } from "@cpq-platform/db";
import { expect, it } from "vitest";
import {
  platformAuditService as audit,
  emailLogService as emails,
  platformUserService as users,
} from "../src/index.ts";
import { code, setup } from "./harness.ts";

const boss = { userId: "op-owner", role: "platform-owner" };
const support = { userId: "op-support", role: "support" };

async function world() {
  const db = await setup();
  await db.insert(schema.user).values([
    { id: "op-owner", name: "Luca", email: "luca@example.com", role: "platform-owner" },
    { id: "u-1", name: "", email: "anna@example.com" },
    { id: "u-2", name: "Paolo", email: "paolo@example.com", banned: true },
  ]);
  return db;
}

it("invites an operator: whoever has an account gets the role, a new address an account that holds only that", async () => {
  const db = await world();
  expect(await users.inviteOperator(db, boss, { email: " Anna@Example.com ", role: "support" })).toEqual({
    id: "u-1",
    isNew: false,
  });
  const made = await users.inviteOperator(db, boss, { email: "nuovo@example.com", role: "platform-viewer" });
  expect(made.isNew).toBe(true);
  const operators = await users.list(db, boss, { filter: "operators" });
  expect(operators.map((o) => [o.email, o.platformRole]).sort()).toEqual([
    ["anna@example.com", "support"],
    ["luca@example.com", "platform-owner"],
    ["nuovo@example.com", "platform-viewer"],
  ]);

  const invite = (email: string, role = "support", ctx = boss) =>
    code(users.inviteOperator(db, ctx, { email, role: role as "support" }));
  expect(await invite("anna@example.com")).toBe("conflict");
  expect(await invite("paolo@example.com")).toBe("conflict");
  expect(await invite("non-un-indirizzo")).toBe("invalid");
  expect(await invite("x@example.com", "user")).toBe("invalid");
  expect(await invite("x@example.com", "support", { userId: "op-admin", role: "platform-admin" })).toBe("forbidden");
  const { rows } = await audit.list(db, boss);
  expect(rows.map((r) => [r.action, r.actorName, r.targetName])).toEqual([
    ["operator.invite", "Luca", "nuovo@example.com"],
    ["operator.invite", "Luca", "anna@example.com"],
  ]);
});

it("reads the register in pages that miss nothing, and exports it only for who may", async () => {
  const db = await world();
  const at = new Date("2026-12-24T10:00:00Z");
  for (let i = 0; i < 5; i++) await audit.record(db, { actorId: "op-owner", action: "settings.update" }, at);
  const seen = new Set<string>();
  let before: string | undefined;
  do {
    const page = await audit.list(db, support, { limit: 2, before });
    for (const r of page.rows) seen.add(r.id);
    before = page.next ?? undefined;
  } while (before);
  expect(seen.size).toBe(5);
  expect(await code(audit.list(db, support, { exporting: true }))).toBe("forbidden");
  expect(await code(audit.list(db, { userId: "u-1", role: "user" }))).toBe("forbidden");
});

it("logs an email without its content and asks the provider how it went, once a minute at most", async () => {
  const db = await world();
  const mail = { template: "quote", recipient: "cliente@example.com", redirected: false };
  const now = new Date("2026-12-24T10:00:00Z");
  await emails.record(db, { ...mail, providerId: "re_1", error: null }, now);
  await emails.record(db, { ...mail, providerId: null, error: "validation_error" }, now);
  const asked: string[] = [];
  const ask = async (id: string) => {
    asked.push(id);
    return "bounced";
  };
  await emails.refresh(db, support, async () => null, now);
  await emails.refresh(db, support, ask, new Date(now.getTime() + 30_000));
  expect(asked).toEqual([]);
  await emails.refresh(db, support, ask, new Date(now.getTime() + 90_000));
  await emails.refresh(db, support, ask, new Date(now.getTime() + 300_000));
  expect(asked).toEqual(["re_1"]);
  expect((await emails.list(db, support)).map((e) => e.status).sort()).toEqual(["bounced", "failed"]);
  expect(await code(emails.list(db, { userId: "u-1", role: "user" }))).toBe("forbidden");
});
