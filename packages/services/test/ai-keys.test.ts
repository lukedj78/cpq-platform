import { randomBytes } from "node:crypto";
import { schema, withTenant } from "@cpq-platform/db";
import { describe, expect, it } from "vitest";
import { aiKeysService } from "../src/ai-keys.ts";
import { boxKey, open, seal } from "../src/secret-box.ts";
import { code, ctx, modeler, owner, sales, setup } from "./harness.ts";

const secret = randomBytes(32).toString("base64");
const key = `sk-ant-api03-${"a".repeat(40)}WXYZ`;

describe("the secret box", () => {
  it("opens only with its key and for what it was bound to", () => {
    const k = boxKey(secret);
    const box = seal(k, "hello", "org-a");
    expect(box).not.toContain("hello");
    expect(open(k, box, "org-a")).toBe("hello");
    expect(open(k, box, "org-b")).toBeNull();
    expect(open(boxKey(randomBytes(32).toString("base64")), box, "org-a")).toBeNull();
    expect(open(k, `${box.slice(0, -2)}AA`, "org-a")).toBeNull();
  });

  it("refuses a missing or short secret", () => {
    expect(() => boxKey(undefined)).toThrow(/EVE_KEYS_SECRET/);
    expect(() => boxKey(randomBytes(16).toString("base64"))).toThrow(/EVE_KEYS_SECRET/);
  });
});

describe("an organization's own AI key (C14)", () => {
  it("is saved encrypted by owners and admins, shown by its last four characters, and recorded without the key", async () => {
    const db = await setup();
    expect(await code(aiKeysService.set(db, sales, { provider: "anthropic", key }, secret))).toBe("forbidden");
    expect(await code(aiKeysService.set(db, modeler, { provider: "anthropic", key }, secret))).toBe("forbidden");
    expect(await code(aiKeysService.list(db, sales))).toBe("forbidden");
    expect(await code(aiKeysService.set(db, owner, { provider: "anthropic", key: "hello" }, secret))).toBe("invalid");
    expect(await code(aiKeysService.set(db, owner, { provider: "openai", key }, secret))).toBe("invalid");

    await aiKeysService.set(db, owner, { provider: "anthropic", key: ` ${key} ` }, secret);
    expect(await aiKeysService.list(db, owner)).toMatchObject([{ provider: "anthropic", last4: "WXYZ" }]);

    const rows = await withTenant(db, { organizationId: "org-a" }, (tx) => tx.select().from(schema.aiKeys));
    expect(JSON.stringify(rows)).not.toContain(key);
    const log = await withTenant(db, { organizationId: "org-a" }, (tx) => tx.select().from(schema.auditLog));
    expect(log.map((e) => e.action)).toEqual(["ai_key.set"]);
    expect(JSON.stringify(log)).not.toContain(key.slice(10));

    expect(await aiKeysService.keyFor(db, "org-a", "anthropic", secret)).toBe(key);
  });

  it("never serves another organization, even when its row is copied there", async () => {
    const db = await setup();
    await aiKeysService.set(db, owner, { provider: "anthropic", key }, secret);
    const other = ctx("u-other", "owner", "org-b");
    expect(await aiKeysService.list(db, other)).toEqual([]);
    expect(await aiKeysService.keyFor(db, "org-b", "anthropic", secret)).toBeNull();
    // RLS: org-b sees no row of org-a's, and cannot write one under org-a's name.
    const seen = await withTenant(db, { organizationId: "org-b" }, (tx) => tx.select().from(schema.aiKeys));
    expect(seen).toEqual([]);
    // A ciphertext copied into org-b's row does not open there.
    const [row] = await withTenant(db, { organizationId: "org-a" }, (tx) => tx.select().from(schema.aiKeys));
    await withTenant(db, { organizationId: "org-b" }, (tx) =>
      tx.insert(schema.aiKeys).values({ ...(row as typeof schema.aiKeys.$inferInsert), organizationId: "org-b" }),
    );
    expect(await aiKeysService.keyFor(db, "org-b", "anthropic", secret)).toBeNull();
  });

  it("is replaced or removed, and a key that no longer opens reads as none", async () => {
    const db = await setup();
    await aiKeysService.set(db, owner, { provider: "anthropic", key }, secret);
    const next = `sk-ant-api03-${"b".repeat(40)}LAST`;
    await aiKeysService.set(db, owner, { provider: "anthropic", key: next }, secret);
    expect(await aiKeysService.list(db, owner)).toMatchObject([{ last4: "LAST" }]);
    expect(await aiKeysService.keyFor(db, "org-a", "anthropic", secret)).toBe(next);
    expect(await aiKeysService.keyFor(db, "org-a", "anthropic", randomBytes(32).toString("base64"))).toBeNull();
    expect(await code(aiKeysService.remove(db, sales, { provider: "anthropic" }))).toBe("forbidden");
    await aiKeysService.remove(db, owner, { provider: "anthropic" });
    expect(await aiKeysService.list(db, owner)).toEqual([]);
    expect(await code(aiKeysService.remove(db, owner, { provider: "anthropic" }))).toBe("not_found");
    const log = await withTenant(db, { organizationId: "org-a" }, (tx) => tx.select().from(schema.auditLog));
    expect(log.map((e) => e.action).sort()).toEqual(["ai_key.removed", "ai_key.set", "ai_key.set"]);
  });
});
