// The Fetta A model lifecycle on a real Postgres (PGlite), connected as the application role.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { type Db, schema } from "@cpq-platform/db";
import { E } from "@cpq-platform/engine";
import { PGlite } from "@electric-sql/pglite";
import { vector } from "@electric-sql/pglite-pgvector";
import { drizzle } from "drizzle-orm/pglite";
import { describe, expect, it } from "vitest";
import { type ServiceContext, ServiceError } from "../src/context.ts";
import { modelService as m } from "../src/models.ts";

const migrations = join(import.meta.dirname, "..", "..", "db", "migrations");

async function setup(): Promise<Db> {
  const pg = new PGlite({ extensions: { vector } });
  for (const f of readdirSync(migrations)
    .filter((f) => f.endsWith(".sql"))
    .sort())
    await pg.exec(readFileSync(join(migrations, f), "utf8"));
  await pg.exec("set role app_rls");
  return drizzle(pg, { schema }) as unknown as Db;
}

const ctx = (userId: string, role: ServiceContext["role"], organizationId = "org-a"): ServiceContext => ({
  organizationId,
  userId,
  role,
  channel: "ui",
});
const modeler = ctx("u-modeler", "modeler");
const owner = ctx("u-owner", "owner");
const sales = ctx("u-sales", "sales");

const code = (p: Promise<unknown>) =>
  p.then(
    () => "ok",
    (e) => (e instanceof ServiceError ? e.code : String(e)),
  );

async function doorWithDraft(db: Db) {
  const product = await m.createProduct(db, modeler, { key: "porta", name: "Porta industriale" });
  await m.applyCommand(db, modeler, product.id, {
    type: "attribute.add",
    attribute: { id: "larghezza", type: "integer", min: 1000, max: 8000 },
  });
  await m.applyCommand(db, modeler, product.id, {
    type: "attribute.add",
    attribute: { id: "manto", type: "enum", options: [{ id: "acciaio" }, { id: "coibentato" }] },
  });
  return product;
}

describe("model lifecycle", () => {
  it("create → edit by commands → test → review → approve → publish an immutable version", async () => {
    const db = await setup();
    const product = await doorWithDraft(db);
    let draft = await m.getDraft(db, modeler, product.id);
    expect(draft.commandCount).toBe(2);
    expect(draft.publishable).toBe(true);

    await m.saveTestCase(db, modeler, product.id, {
      name: "larghezza sola è incompleta",
      selections: { larghezza: 3000 },
      expectation: { status: "incomplete" },
    });
    expect((await m.runTests(db, modeler, product.id)).every((t) => t.result.passed)).toBe(true);

    draft = await m.requestReview(db, modeler, product.id);
    expect(draft.status).toBe("in_review");
    expect(await code(m.approve(db, modeler, product.id))).toBe("forbidden"); // modelers do not approve
    draft = await m.approve(db, owner, product.id);
    expect(draft.status).toBe("approved");

    const v1 = await m.publish(db, modeler, product.id, "prima versione");
    expect(v1.number).toBe(1);
    expect(v1.documentSha256).toMatch(/^[0-9a-f]{64}$/);

    draft = await m.getDraft(db, modeler, product.id);
    expect(draft).toMatchObject({ status: "editing", baseVersionId: v1.id, commandCount: 0 });
    expect((await m.getVersion(db, sales, v1.id)).document.model.version).toBe(1);
    expect(await m.listPublished(db, sales)).toMatchObject([{ productId: product.id, versionId: v1.id, number: 1 }]);
    expect((await m.getLatestVersion(db, sales, product.id)).id).toBe(v1.id);
  });

  it("a change after approval sends the draft back to editing", async () => {
    const db = await setup();
    const product = await doorWithDraft(db);
    await m.requestReview(db, modeler, product.id);
    await m.approve(db, owner, product.id);
    const d = await m.applyCommand(db, modeler, product.id, { type: "product.rename", label: "Porta sezionale" });
    expect(d.status).toBe("editing");
    expect(await code(m.publish(db, modeler, product.id))).toBe("conflict");
  });

  it("review is refused while the engine reports errors or a test fails", async () => {
    const db = await setup();
    const product = await m.createProduct(db, modeler, { key: "vuoto", name: "Vuoto" });
    expect(await code(m.requestReview(db, modeler, product.id))).toBe("invalid");

    const door = await doorWithDraft(db);
    await m.saveTestCase(db, modeler, door.id, { name: "sbagliato", selections: {}, expectation: { status: "valid" } });
    expect(await code(m.requestReview(db, modeler, door.id))).toBe("invalid");
  });

  it("whoever asked for review cannot approve it", async () => {
    const db = await setup();
    const product = await m.createProduct(db, owner, { key: "porta", name: "Porta" });
    await m.applyCommand(db, owner, product.id, { type: "attribute.add", attribute: { id: "x", type: "boolean" } });
    await m.requestReview(db, owner, product.id);
    expect(await code(m.approve(db, owner, product.id))).toBe("forbidden");
  });

  it("undo replays the log without the last command", async () => {
    const db = await setup();
    const product = await doorWithDraft(db);
    await m.applyCommand(db, modeler, product.id, {
      type: "constraint.add",
      constraint: { id: "c", severity: "hard", expr: E.cmp("<=", E.ref("larghezza"), E.lit(6000)), message: "max 6 m" },
    });
    const d = await m.undo(db, modeler, product.id);
    expect(d.commandCount).toBe(2);
    expect(d.document.model.constraints).toEqual([]);
    const history = await m.history(db, modeler, product.id);
    expect(history.map((h) => [h.seq, h.channel, h.authorId])).toEqual([
      [1, "ui", "u-modeler"],
      [2, "ui", "u-modeler"],
    ]);
  });

  it("refuses a bad command with a typed error and records nothing", async () => {
    const db = await setup();
    const product = await doorWithDraft(db);
    expect(await code(m.applyCommand(db, modeler, product.id, { type: "rule.remove", id: "nope" }))).toBe("not_found");
    expect((await m.getDraft(db, modeler, product.id)).commandCount).toBe(2);
  });

  it("sales can read but not edit; another tenant sees nothing", async () => {
    const db = await setup();
    const product = await doorWithDraft(db);
    expect(await code(m.applyCommand(db, sales, product.id, { type: "product.rename", label: "x" }))).toBe("forbidden");
    expect(await m.listProducts(db, ctx("u-x", "owner", "org-b"))).toEqual([]);
    expect(await code(m.getDraft(db, ctx("u-x", "owner", "org-b"), product.id))).toBe("not_found");
  });
});
