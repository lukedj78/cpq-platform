import { describe, expect, it } from "vitest";
import { apiKeyFrom, apiKeyService as k } from "../src/api-keys.ts";
import { auditService } from "../src/audit.ts";
import { code, ctx, owner, sales, setup } from "./harness.ts";

const configure = { name: "Gestionale", environment: "live" as const, scopes: ["configure"] };

describe("API keys (C5)", () => {
  it("shows a key once, stores only its start, and lists it with who made it", async () => {
    const db = await setup();
    const { key, view } = await k.create(db, owner, configure);
    expect(key).toMatch(/^cpq_live_[0-9A-Za-z]{43}$/);
    expect(view.start).toBe(key.slice(0, 13));
    const list = await k.list(db, owner);
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ name: "Gestionale", environment: "live", scopes: ["configure"], lastUsedAt: null });
    expect(JSON.stringify(list)).not.toContain(key.slice(13));
  });

  it("verifies a key from the Authorization header, in its organization, and marks it used", async () => {
    const db = await setup();
    const { key } = await k.create(db, owner, configure);
    const who = await k.verify(db, `Bearer ${key}`, "configure");
    expect(who).toMatchObject({
      organizationId: "org-a",
      scopes: ["configure"],
      environment: "live",
      name: "Gestionale",
    });
    expect((await k.list(db, owner))[0]?.lastUsedAt).toBeInstanceOf(Date);
  });

  it("refuses a missing, malformed, unknown or revoked key the same way", async () => {
    const db = await setup();
    const { key, view } = await k.create(db, owner, { ...configure, environment: "test" });
    expect(await code(k.verify(db, null, "configure"))).toBe("forbidden");
    expect(await code(k.verify(db, "Bearer nope", "configure"))).toBe("forbidden");
    expect(await code(k.verify(db, `Bearer cpq_test_${"x".repeat(43)}`, "configure"))).toBe("forbidden");
    await k.revoke(db, owner, view.id);
    expect(await code(k.verify(db, key, "configure"))).toBe("forbidden");
    expect(await k.list(db, owner)).toEqual([]);
    expect(await code(k.revoke(db, owner, view.id))).toBe("not_found");
  });

  it("keeps keys to their organization: another tenant neither lists nor revokes them", async () => {
    const db = await setup();
    const { view } = await k.create(db, owner, configure);
    const other = ctx("u-other", "owner", "org-b");
    expect(await k.list(db, other)).toEqual([]);
    expect(await code(k.revoke(db, other, view.id))).toBe("not_found");
  });

  it("lets only owners and admins manage keys, and checks name and permissions", async () => {
    const db = await setup();
    expect(await code(k.list(db, sales))).toBe("forbidden");
    expect(await code(k.create(db, sales, configure))).toBe("forbidden");
    expect(await code(k.create(db, ctx("u-admin", "admin"), configure))).toBe("ok");
    expect(await code(k.create(db, owner, { ...configure, name: " " }))).toBe("invalid");
    expect(await code(k.create(db, owner, { ...configure, scopes: [] }))).toBe("invalid");
    expect(await code(k.create(db, owner, { ...configure, scopes: ["model:write"] }))).toBe("invalid");
  });

  it("writes making and revoking a key in the activity register, without the key", async () => {
    const db = await setup();
    const { key, view } = await k.create(db, owner, configure);
    await k.revoke(db, owner, view.id);
    const { rows } = await auditService.list(db, owner);
    expect(rows.map((r) => [r.action, r.subjectLabel])).toEqual([
      ["api_key.revoked", "Gestionale"],
      ["api_key.created", "Gestionale"],
    ]);
    expect(JSON.stringify(rows)).not.toContain(key.slice(13));
  });

  it("reads the key out of a Bearer header only when it is shaped like one", () => {
    const key = `cpq_live_${"A".repeat(43)}`;
    expect(apiKeyFrom(`Bearer ${key}`)).toBe(key);
    expect(apiKeyFrom(key)).toBe(key);
    expect(apiKeyFrom(`Basic ${key}`)).toBeNull();
    expect(apiKeyFrom(undefined)).toBeNull();
  });
});
