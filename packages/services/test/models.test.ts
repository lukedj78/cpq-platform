// The Fetta A model lifecycle on a real Postgres (PGlite), connected as the application role.
import { type Db, schema, withTenant } from "@cpq-platform/db";
import { E } from "@cpq-platform/engine";
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { modelService as m } from "../src/models.ts";
import { code, ctx, line, modeler, owner, sales, setup } from "./harness.ts";

async function doorWithDraft(db: Db) {
  const product = await m.createProduct(db, modeler, {
    configuratorId: await line(db),
    key: "porta",
    name: "Porta industriale",
  });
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
    expect(draft).toMatchObject({ status: "editing", baseVersionId: v1.id, commandCount: 0, unchangedFrom: 1 });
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
    const product = await m.createProduct(db, modeler, { configuratorId: await line(db), key: "vuoto", name: "Vuoto" });
    expect(await code(m.requestReview(db, modeler, product.id))).toBe("invalid");

    const door = await doorWithDraft(db);
    await m.saveTestCase(db, modeler, door.id, { name: "sbagliato", selections: {}, expectation: { status: "valid" } });
    expect(await code(m.requestReview(db, modeler, door.id))).toBe("invalid");
  });

  it("publication is refused when a test saved after the approval fails (D27)", async () => {
    const db = await setup();
    const product = await doorWithDraft(db);
    await m.requestReview(db, modeler, product.id);
    await m.approve(db, owner, product.id);
    await m.saveTestCase(db, modeler, product.id, { name: "T-03", selections: {}, expectation: { status: "valid" } });
    const refused = await m.publish(db, modeler, product.id).catch((e: unknown) => e);
    expect(refused).toMatchObject({ code: "invalid", details: { failing: [{ name: "T-03" }] } });
    expect(await m.listVersions(db, modeler, product.id)).toEqual([]);
  });

  it("a support access, which may only look, reads a product's draft, its history and its tests", async () => {
    const db = await setup();
    const product = await doorWithDraft(db);
    const support = { ...owner, readOnly: true };
    expect((await m.getDraft(db, support, product.id)).status).toBe("editing");
    expect((await m.getOverview(db, support, product.id)).key).toBe("porta");
    expect(await m.history(db, support, product.id)).toHaveLength(2);
    expect((await m.versionHistory(db, support, product.id)).versions).toEqual([]);
    expect((await m.simulate(db, support, product.id, {})).draft).toBeDefined();
    expect(await m.runTests(db, support, product.id)).toEqual([]);
  });

  it("a model file becomes the draft's commands, never over work in progress (D33)", async () => {
    const db = await setup();
    const from = await doorWithDraft(db);
    const file = JSON.parse(JSON.stringify((await m.getDraft(db, modeler, from.id)).document));
    expect(await m.readModelFile(modeler, file)).toEqual({ schema: 1, rules: 0, modules: 0 });

    const product = await m.createProduct(db, modeler, { configuratorId: await line(db), key: "altra", name: "Altra" });
    const draft = await m.importModel(db, modeler, product.id, file);
    expect(draft).toMatchObject({ status: "editing", commandCount: 2 });
    // The product keeps its own code and name.
    expect(draft.document.model).toMatchObject({ id: "altra", label: "Altra" });
    expect(draft.document.model.attributes.map((x) => x.id)).toEqual(["larghezza", "manto"]);
    expect(await code(m.importModel(db, modeler, product.id, file))).toBe("conflict");
    expect((await m.undo(db, modeler, product.id)).document.model.attributes).toHaveLength(1);

    const wrong = structuredClone(file);
    wrong.model.attributes[0].min = "mille";
    const refused = await m.readModelFile(modeler, wrong).catch((e: unknown) => e);
    expect(refused).toMatchObject({
      code: "invalid",
      details: { issues: [{ path: ["model", "attributes", 0, "min"], expected: "number" }] },
    });
    file.model.schemaVersion = 99;
    expect(await m.readModelFile(modeler, file).catch((e: unknown) => e)).toMatchObject({ details: { schema: 99 } });
    expect(await code(m.importModel(db, sales, product.id, file))).toBe("forbidden");
  });

  it("each run of the tests stays in the product's history, with its model and its reason (E6)", async () => {
    const db = await setup();
    const product = await doorWithDraft(db);
    // Nothing to run is not a run.
    await m.runTests(db, modeler, product.id);
    expect(await m.listTestRuns(db, modeler, product.id)).toEqual([]);

    const bad = await m.saveTestCase(db, modeler, product.id, {
      name: "sbagliato",
      selections: {},
      expectation: { status: "valid" },
    });
    await m.saveTestCase(db, modeler, product.id, { name: "libero", selections: {}, expectation: {} });
    await m.runTests(db, modeler, product.id);
    // A review the tests stop leaves nothing behind; who may only look leaves no trace either.
    expect(await code(m.requestReview(db, modeler, product.id))).toBe("invalid");
    await m.runTests(db, { ...modeler, readOnly: true }, product.id);
    await m.deleteTestCase(db, modeler, product.id, bad.id);
    await m.runTests(db, { ...modeler, channel: "eve" }, product.id);
    await m.requestReview(db, modeler, product.id);
    await m.approve(db, owner, product.id);
    await m.publish(db, modeler, product.id);
    const draft = expect.any(Number);
    expect(await m.listTestRuns(db, modeler, product.id)).toMatchObject([
      { number: 4, target: "version", targetNumber: 1, passed: 1, total: 1, reason: "publish" },
      { number: 3, target: "draft", targetNumber: draft, passed: 1, total: 1, reason: "review" },
      { number: 2, target: "draft", passed: 1, total: 1, reason: "manual", channel: "eve" },
      { number: 1, target: "draft", passed: 1, total: 2, reason: "manual", channel: "ui" },
    ]);
    expect(await m.listTestRuns(db, ctx("u-other", "owner", "org-other"), product.id)).toEqual([]);
  });

  it("whoever asked for review cannot approve it", async () => {
    const db = await setup();
    const product = await m.createProduct(db, owner, { configuratorId: await line(db), key: "porta", name: "Porta" });
    await m.applyCommand(db, owner, product.id, { type: "attribute.add", attribute: { id: "x", type: "boolean" } });
    await m.requestReview(db, owner, product.id);
    expect(await code(m.approve(db, owner, product.id))).toBe("forbidden");
  });

  it("the one person who can approve approves their own review, saying so; a second approver brings four eyes back", async () => {
    const db = await setup();
    const at = new Date(Date.UTC(2026, 11, 22));
    await db.insert(schema.user).values([
      { id: "u-owner", name: "Luca", email: "luca@valbrina.test" },
      { id: "u-modeler", name: "Marco", email: "marco@valbrina.test" },
      { id: "u-admin", name: "Anna", email: "anna@valbrina.test" },
    ]);
    await db.insert(schema.organization).values([{ id: "org-a", name: "Valbrina", slug: "valbrina", createdAt: at }]);
    // An owner and a modeler (who cannot approve): the owner is the one approver.
    await db.insert(schema.member).values([
      { id: "m-owner", organizationId: "org-a", userId: "u-owner", role: "owner", createdAt: at },
      { id: "m-modeler", organizationId: "org-a", userId: "u-modeler", role: "modeler", createdAt: at },
    ]);
    const product = await m.createProduct(db, owner, { configuratorId: await line(db), key: "porta", name: "Porta" });
    await m.applyCommand(db, owner, product.id, { type: "attribute.add", attribute: { id: "x", type: "boolean" } });
    const asked = await m.requestReview(db, owner, product.id);
    expect(asked.soleApprover).toBe(true);
    // Without saying so, still refused: the exception is a choice the person makes.
    expect(await code(m.approve(db, owner, product.id))).toBe("forbidden");
    const approved = await m.approve(db, owner, product.id, { own: true });
    expect(approved).toMatchObject({ status: "approved", approvedBy: "u-owner" });
    const [entry] = await withTenant(db, { organizationId: "org-a", readOnly: true }, (tx) =>
      tx.select().from(schema.auditLog).where(eq(schema.auditLog.action, "model.approved")),
    );
    expect(entry?.details).toMatchObject({ own: true });
    await m.publish(db, owner, product.id);

    // A second owner or admin: their yes is needed again, whatever the first one says.
    await db
      .insert(schema.member)
      .values([{ id: "m-admin", organizationId: "org-a", userId: "u-admin", role: "admin", createdAt: at }]);
    await m.applyCommand(db, owner, product.id, { type: "attribute.add", attribute: { id: "y", type: "boolean" } });
    const again = await m.requestReview(db, owner, product.id);
    expect(again.soleApprover).toBe(false);
    expect(await code(m.approve(db, owner, product.id, { own: true }))).toBe("forbidden");
    expect(await code(m.approve(db, ctx("u-admin", "admin"), product.id))).toBe("ok");
  });

  it("a modeler cannot approve their own review even alone", async () => {
    const db = await setup();
    const product = await doorWithDraft(db);
    await m.requestReview(db, modeler, product.id);
    expect(await code(m.approve(db, modeler, product.id, { own: true }))).toBe("forbidden");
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

  it("redo puts back what undo took off, as its author wrote it, until a new change", async () => {
    const db = await setup();
    const product = await doorWithDraft(db);
    const max6 = {
      type: "constraint.add",
      constraint: { id: "c", severity: "hard", expr: E.cmp("<=", E.ref("larghezza"), E.lit(6000)), message: "max 6 m" },
    };
    await m.applyCommand(db, { ...modeler, channel: "eve" }, product.id, max6);
    expect((await m.undo(db, owner, product.id)).redoCount).toBe(1);
    const back = await m.redo(db, owner, product.id);
    expect(back.redoCount).toBe(0);
    expect(back.document.model.constraints.map((c) => c.id)).toEqual(["c"]);
    const history = await m.history(db, owner, product.id);
    expect(history.at(-1)).toMatchObject({ channel: "eve", authorId: "u-modeler" });
    expect(await code(m.redo(db, owner, product.id))).toBe("conflict");
    await m.undo(db, owner, product.id);
    await m.applyCommand(db, owner, product.id, { type: "attribute.add", attribute: { id: "y", type: "boolean" } });
    expect(await code(m.redo(db, owner, product.id))).toBe("conflict");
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

describe("catalogue summary (wireframe D1)", () => {
  it("gives each product its published version, open draft and test results", async () => {
    const db = await setup();
    const product = await doorWithDraft(db);
    await m.saveTestCase(db, modeler, product.id, {
      name: "larghezza sola è incompleta",
      selections: { larghezza: 3000 },
      expectation: { status: "incomplete" },
    });
    let [row] = await m.listProductSummaries(db, sales);
    expect(row).toMatchObject({
      key: "porta",
      published: null,
      draft: { number: 1, status: "editing", changes: 2, byEve: false },
      tests: { passed: 1, total: 1 },
    });

    await m.requestReview(db, modeler, product.id);
    await m.approve(db, owner, product.id);
    await m.publish(db, modeler, product.id);
    await m.saveTestCase(db, modeler, product.id, {
      name: "attesa sbagliata",
      selections: { larghezza: 3000 },
      expectation: { status: "valid" },
    });
    [row] = await m.listProductSummaries(db, sales);
    expect(row).toMatchObject({ published: 1, draft: null, tests: { passed: 1, total: 2 } });

    const blank = await m.createProduct(db, modeler, { configuratorId: await line(db), key: "tenda", name: "Tenda" });
    await m.applyCommand(db, { ...modeler, channel: "eve" }, blank.id, {
      type: "product.rename",
      label: "Tenda a caduta",
    });
    const rows = await m.listProductSummaries(db, sales);
    expect(rows.map((r) => r.key)).toEqual(["tenda", "porta"]);
    // Publishing draft #1 opened #2, so the new product's draft is #3.
    expect(rows[0]?.draft).toMatchObject({ number: 3, byEve: true, changes: 1, eveChanges: 1 });
    expect(await m.listProductSummaries(db, ctx("u-x", "owner", "org-b"))).toEqual([]);
  });
});

describe("product overview (wireframe D2)", () => {
  it("sums up the draft, the published version, the model and the latest activity", async () => {
    const db = await setup();
    const product = await doorWithDraft(db);
    let o = await m.getOverview(db, sales, product.id);
    expect(o).toMatchObject({
      key: "porta",
      draft: { number: 1, status: "editing", base: null, changes: 2, errors: 0 },
      published: null,
      numbers: { attributes: 2, rules: 0, constraints: 0, prices: 0 },
      tests: { passed: 0, total: 0 },
    });
    expect(o.activity.map((a) => a.kind === "change" && a.subject)).toEqual(["manto", "larghezza"]);

    await m.requestReview(db, modeler, product.id);
    await m.approve(db, owner, product.id);
    await m.publish(db, modeler, product.id);
    await m.applyCommand(db, { ...modeler, channel: "eve" }, product.id, { type: "product.rename", label: "Porta" });
    o = await m.getOverview(db, sales, product.id);
    expect(o.draft).toMatchObject({ number: 2, base: 1, changes: 1, last: { channel: "eve" } });
    expect(o.published).toMatchObject({ number: 1, configurations: 0 });
    expect(o.published?.sha).toMatch(/^[0-9a-f]{7}$/);
    // Publishing clears the command log: the published draft's changes live on in the version.
    expect(o.activity.map((a) => a.kind)).toEqual(["change", "publish"]);
    // A removed element keeps the name it had when published; the drawing has none of its own.
    await m.applyCommand(db, modeler, product.id, {
      type: "attribute.add",
      attribute: { id: "tinta", label: "Tinta", type: "boolean" },
    });
    await m.applyCommand(db, modeler, product.id, { type: "attribute.remove", id: "manto" });
    await m.applyCommand(db, modeler, product.id, { type: "visual.set", visual: null });
    o = await m.getOverview(db, sales, product.id);
    expect(o.activity.map((a) => a.kind === "change" && a.subject)).toEqual(["", "manto", false]);
    expect(await code(m.getOverview(db, ctx("u-x", "owner", "org-b"), product.id))).toBe("not_found");
  });
});

describe("comparing versions (F1.7.2)", () => {
  it("shows what changed from the previous version, or between any two", async () => {
    const db = await setup();
    const product = await doorWithDraft(db);
    await m.requestReview(db, modeler, product.id);
    await m.approve(db, owner, product.id);
    const v1 = await m.publish(db, modeler, product.id);
    await m.applyCommand(db, modeler, product.id, {
      type: "attribute.add",
      attribute: { id: "motore", type: "boolean" },
    });
    await m.requestReview(db, modeler, product.id);
    await m.approve(db, owner, product.id);
    const v2 = await m.publish(db, modeler, product.id);

    const first = await m.compareVersions(db, sales, v1.id);
    expect(first.from).toBeNull();
    expect(first.diff.counts).toEqual({ added: 2, modified: 0, removed: 0 });

    const next = await m.compareVersions(db, sales, v2.id);
    expect(next.from).toEqual({ id: v1.id, number: 1 });
    expect(next.diff.changes.map((c) => [c.key, c.change])).toEqual([["attribute:motore", "added"]]);

    const back = await m.compareVersions(db, sales, v1.id, v2.id);
    expect(back.diff.changes.map((c) => [c.key, c.change])).toEqual([["attribute:motore", "removed"]]);

    const other = await m.createProduct(db, modeler, { configuratorId: await line(db), key: "tenda", name: "Tenda" });
    await m.applyCommand(db, modeler, other.id, {
      type: "attribute.add",
      attribute: { id: "larghezza", type: "integer", min: 500, max: 5000 },
    });
    await m.requestReview(db, modeler, other.id);
    await m.approve(db, owner, other.id);
    const t1 = await m.publish(db, modeler, other.id);
    expect(await code(m.compareVersions(db, sales, v1.id, t1.id))).toBe("invalid");
    expect(await code(m.compareVersions(db, ctx("u-x", "owner", "org-b"), v1.id))).toBe("not_found");
  });
});

describe("what goes with a comparison (D40)", () => {
  it("names who last changed each element, undone changes left out, on the draft and between versions", async () => {
    const db = await setup();
    const product = await doorWithDraft(db);
    await m.requestReview(db, modeler, product.id);
    await m.approve(db, owner, product.id);
    const v1 = await m.publish(db, modeler, product.id, "prima");
    const motor = { id: "motore", type: "boolean" };
    await m.applyCommand(db, modeler, product.id, { type: "attribute.add", attribute: motor });
    await m.applyCommand(db, owner, product.id, {
      type: "attribute.update",
      attribute: { ...motor, label: "Motore" },
    });
    await m.applyCommand(db, modeler, product.id, { type: "attribute.remove", id: "manto" });
    await m.undo(db, modeler, product.id);

    const draft = await m.changeFacts(db, sales, product.id, { fromVersionId: v1.id, toVersionId: null });
    expect(Object.keys(draft.authors)).toEqual(["attribute:motore"]);
    expect(draft.note).toBeNull();

    await m.requestReview(db, modeler, product.id);
    await m.approve(db, owner, product.id);
    const v2 = await m.publish(db, modeler, product.id, "motore");
    const versions = await m.changeFacts(db, sales, product.id, { fromVersionId: v1.id, toVersionId: v2.id });
    expect(versions.note).toBe("motore");
    expect(Object.keys(versions.authors)).toEqual(["attribute:motore"]);
    expect(versions.authors["attribute:motore"]?.by).toBe(draft.authors["attribute:motore"]?.by);
    const first = await m.changeFacts(db, sales, product.id, { fromVersionId: null, toVersionId: v1.id });
    expect(Object.keys(first.authors).sort()).toEqual(["attribute:larghezza", "attribute:manto"]);
  });

  it("lists the test cases that change outcome", async () => {
    const db = await setup();
    const product = await doorWithDraft(db);
    await m.saveTestCase(db, modeler, product.id, {
      name: "9 metri non si fa",
      selections: { larghezza: 9000, manto: "acciaio" },
      expectation: { status: "invalid" },
    });
    await m.requestReview(db, modeler, product.id);
    await m.approve(db, owner, product.id);
    const v1 = await m.publish(db, modeler, product.id);
    const range = { fromVersionId: v1.id, toVersionId: null };
    expect((await m.changeFacts(db, sales, product.id, range)).tests).toEqual([]);
    await m.applyCommand(db, modeler, product.id, {
      type: "attribute.update",
      attribute: { id: "larghezza", type: "integer", min: 1000, max: 10_000 },
    });
    expect((await m.changeFacts(db, sales, product.id, range)).tests).toMatchObject([
      { name: "9 metri non si fa", passed: false },
    ]);
    expect(await code(m.changeFacts(db, ctx("u-x", "owner", "org-b"), product.id, range))).toBe("not_found");
  });
});

describe("Rules nothing sets off (D38)", () => {
  it("tries the test cases and the saved configurations on the draft", async () => {
    const db = await setup();
    const product = await doorWithDraft(db);
    const rule = (id: string, over: number) => ({
      type: "rule.add",
      rule: {
        id,
        when: { k: "cmp", op: ">", a: { k: "ref", id: "larghezza" }, b: { k: "lit", v: over } },
        actions: [{ do: "require", attr: "manto", values: ["coibentato"] }],
      },
    });
    await m.applyCommand(db, modeler, product.id, rule("r_larga", 4000));
    await m.applyCommand(db, modeler, product.id, rule("r_enorme", 7000));
    expect(await m.ruleActivity(db, sales, product.id)).toEqual({
      tests: 0,
      configurations: 0,
      never: ["r_larga", "r_enorme"],
    });
    await m.saveTestCase(db, modeler, product.id, {
      name: "larga",
      selections: { larghezza: 5000 },
      expectation: { status: "valid" },
    });
    expect(await m.ruleActivity(db, sales, product.id)).toMatchObject({ tests: 1, never: ["r_enorme"] });
    expect(await code(m.ruleActivity(db, ctx("u-x", "owner", "org-b"), product.id))).toBe("not_found");
  });
});

describe("version history (D11)", () => {
  it("lists the draft and the published versions, newest first, each with its hash", async () => {
    const db = await setup();
    const product = await doorWithDraft(db);
    await m.requestReview(db, modeler, product.id);
    await m.approve(db, owner, product.id);
    const v1 = await m.publish(db, modeler, product.id, "prima");
    await m.applyCommand(db, modeler, product.id, {
      type: "attribute.add",
      attribute: { id: "motore", type: "boolean" },
    });
    await m.requestReview(db, modeler, product.id);
    await m.approve(db, owner, product.id);
    const v2 = await m.publish(db, modeler, product.id);

    const history = await m.versionHistory(db, sales, product.id);
    expect(history.versions.map((v) => [v.id, v.number, v.configurations])).toEqual([
      [v2.id, 2, 0],
      [v1.id, 1, 0],
    ]);
    expect(history.versions[1]).toMatchObject({ sha: v1.documentSha256.slice(0, 7), note: "prima" });
    // Nothing changed since v2: the next draft is born with its first change.
    expect(history.draft).toBeNull();
    expect((await m.getDraft(db, modeler, product.id)).unchangedFrom).toBe(2);
    await m.applyCommand(db, modeler, product.id, {
      type: "attribute.add",
      attribute: { id: "luce", type: "boolean" },
    });
    const open = (await m.versionHistory(db, sales, product.id)).draft;
    expect(open?.status).toBe("editing");
    expect(open?.sha).toMatch(/^[0-9a-f]{7}$/);
    expect((await m.getDraft(db, modeler, product.id)).unchangedFrom).toBeNull();
    expect(await code(m.versionHistory(db, ctx("u-x", "owner", "org-b"), product.id))).toBe("not_found");
  });
});

describe("discarding the draft (D32)", () => {
  it("drops every change, eve's included, and starts again from the published version", async () => {
    const db = await setup();
    const product = await doorWithDraft(db);
    await m.requestReview(db, modeler, product.id);
    await m.approve(db, owner, product.id);
    const v1 = await m.publish(db, modeler, product.id);
    expect(await code(m.discardDraft(db, modeler, product.id))).toBe("conflict");

    await m.applyCommand(db, modeler, product.id, {
      type: "attribute.add",
      attribute: { id: "motore", type: "boolean" },
    });
    await m.applyCommand(db, { ...modeler, channel: "eve" }, product.id, {
      type: "attribute.add",
      attribute: { id: "sensore", type: "boolean" },
    });
    await m.undo(db, modeler, product.id);
    await m.applyCommand(db, { ...modeler, channel: "eve" }, product.id, {
      type: "attribute.add",
      attribute: { id: "luce", type: "boolean" },
    });
    const before = await m.getDraft(db, modeler, product.id);
    expect([before.commandCount, before.eveCount, before.redoCount]).toEqual([2, 1, 0]);

    expect(await code(m.discardDraft(db, sales, product.id))).toBe("forbidden");
    const after = await m.discardDraft(db, modeler, product.id);
    expect([after.commandCount, after.eveCount, after.redoCount, after.status]).toEqual([0, 0, 0, "editing"]);
    expect(after.document).toEqual((await m.getVersion(db, sales, v1.id)).document);
    expect(after.number).toBe(before.number);
  });
});
