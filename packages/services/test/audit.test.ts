import { E } from "@cpq-platform/engine";
import { describe, expect, it } from "vitest";
import { auditService } from "../src/audit.ts";
import { modelService as m } from "../src/models.ts";
import { code, ctx, line, modeler, owner, sales, setup } from "./harness.ts";

const a = auditService;

async function door(db: Awaited<ReturnType<typeof setup>>) {
  const product = await m.createProduct(db, modeler, { configuratorId: await line(db), key: "porta", name: "Porta" });
  await m.applyCommand(db, modeler, product.id, {
    type: "attribute.add",
    attribute: { id: "larghezza", type: "integer", min: 1000, max: 8000 },
  });
  await m.applyCommand(db, { ...modeler, channel: "eve" }, product.id, {
    type: "constraint.add",
    constraint: {
      id: "r_07",
      severity: "hard",
      expr: E.cmp("<=", E.ref("larghezza"), E.lit(6000)),
      message: "max 6 m",
    },
  });
  return product;
}

describe("activity register (C7, C29)", () => {
  it("writes the session's device and masked address on the entry when the context has them", async () => {
    const db = await setup();
    const source = { device: "Mac", ip: "93.41.x.x" };
    const product = await m.createProduct(
      db,
      { ...modeler, source },
      { configuratorId: await line(db), key: "p", name: "P" },
    );
    const { rows } = await a.list(db, owner);
    expect(rows.find((r) => r.subjectId === product.id)?.details).toMatchObject({ key: "p", source });
    expect(rows.find((r) => r.action === "configurator.created")?.details).not.toHaveProperty("source");
  });

  it("records every change with who, from where and on what, newest first", async () => {
    const db = await setup();
    const product = await door(db);
    await m.requestReview(db, modeler, product.id);
    await m.approve(db, owner, product.id);
    await m.publish(db, modeler, product.id, "prima");
    const { rows, next } = await a.list(db, owner);
    expect(next).toBeNull();
    expect(rows.map((r) => [r.action, r.channel, r.actorId])).toEqual([
      ["model.published", "ui", "u-modeler"],
      ["model.approved", "ui", "u-owner"],
      ["model.review_requested", "ui", "u-modeler"],
      ["model.change", "eve", "u-modeler"],
      ["model.change", "ui", "u-modeler"],
      ["product.created", "ui", "u-modeler"],
      ["configurator.created", "ui", "u-owner"],
    ]);
    expect(rows[0]).toMatchObject({ subjectType: "product", subjectId: product.id, subjectLabel: "Porta" });
    expect(rows[0]?.details).toMatchObject({ version: 1, note: "prima" });
    expect(rows[3]?.details).toMatchObject({ draft: 1, command: { type: "constraint.add" } });
    expect(await a.get(db, owner, rows[3]!.id)).toEqual(rows[3]);
  });

  it("filters by person, origin and period, and pages with a cursor", async () => {
    const db = await setup();
    await door(db);
    expect((await a.list(db, owner, { channel: "eve" })).rows).toHaveLength(1);
    expect((await a.list(db, owner, { actorId: "u-owner" })).rows.map((r) => r.action)).toEqual([
      "configurator.created",
    ]);
    const future = new Date(Date.now() + 10 * 86_400_000);
    expect((await a.list(db, owner, { days: 7, now: future })).rows).toEqual([]);
    const first = await a.list(db, owner, { limit: 2 });
    expect(first.rows).toHaveLength(2);
    const second = await a.list(db, owner, { limit: 2, before: first.next! });
    expect(second.rows.map((r) => r.action)).toEqual(["product.created", "configurator.created"]);
    expect(second.next).toBeNull();
    expect(await code(a.list(db, owner, { before: "nope" }))).toBe("invalid");
  });

  it("only owners and admins read it; another tenant sees nothing; the app role cannot rewrite it", async () => {
    const db = await setup();
    await door(db);
    expect(await code(a.list(db, modeler))).toBe("forbidden");
    expect(await code(a.list(db, sales))).toBe("forbidden");
    expect((await a.list(db, ctx("u-x", "owner", "org-b"))).rows).toEqual([]);
    const { rows } = await a.list(db, owner);
    expect(await code(a.get(db, ctx("u-x", "owner", "org-b"), rows[0]!.id))).toBe("not_found");
    await expect(db.execute("update audit_log set action = 'x'")).rejects.toThrow();
    await expect(db.execute("delete from audit_log")).rejects.toThrow();
  });

  it("a refused change leaves no entry", async () => {
    const db = await setup();
    const product = await door(db);
    const before = (await a.list(db, owner)).rows.length;
    await code(m.applyCommand(db, modeler, product.id, { type: "rule.remove", id: "nope" }));
    expect((await a.list(db, owner)).rows).toHaveLength(before);
  });
});
