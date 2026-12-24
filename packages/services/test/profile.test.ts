// Board C10: a person's profile holds their own passkeys and open sessions, never an operator's or another person's.
import { schema } from "@cpq-platform/db";
import { expect, it } from "vitest";
import { profileService } from "../src/index.ts";
import { ctx, setup } from "./harness.ts";

it("reads the person's passkeys and open sessions", async () => {
  const db = await setup();
  const now = new Date("2026-12-24T12:00:00Z");
  const at = (hours: number) => new Date(now.getTime() + hours * 3_600_000);
  await db
    .insert(schema.user)
    .values(["p-luca", "p-sara"].map((id) => ({ id, name: id, email: `${id}@example.test` })));
  const key = (id: string, userId: string, name: string | null, hours: number) => ({
    id,
    name,
    userId,
    publicKey: "k",
    credentialID: id,
    counter: 0,
    deviceType: "multiDevice",
    backedUp: true,
    createdAt: at(hours),
  });
  await db
    .insert(schema.passkey)
    .values([key("k2", "p-luca", null, -1), key("k1", "p-luca", "Mac", -2), key("k3", "p-sara", "iPhone", -3)]);
  const open = (id: string, userId: string, expires: number, impersonatedBy: string | null = null) => ({
    id,
    token: id,
    userId,
    impersonatedBy,
    expiresAt: at(expires),
    createdAt: at(-Number(id.slice(1))),
    updatedAt: now,
  });
  await db
    .insert(schema.session)
    .values([
      open("s2", "p-luca", 5),
      open("s1", "p-luca", 5),
      open("s3", "p-luca", -1),
      open("s4", "p-sara", 5),
      open("s5", "p-luca", 5, "op"),
    ]);
  const p = await profileService.read(db, ctx("p-luca", "sales"), now);
  expect(p).toMatchObject({ name: "p-luca", email: "p-luca@example.test" });
  expect(p.passkeys.map((k) => k.name)).toEqual(["Mac", null]);
  expect(p.sessions.map((s) => s.id)).toEqual(["s1", "s2"]);
});
