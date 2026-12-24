import { schema } from "@cpq-platform/db";
import { E } from "@cpq-platform/engine";
import { describe, expect, it } from "vitest";
import { capabilityService } from "../src/capabilities.ts";
import { configurationService } from "../src/configurations.ts";
import { eveContext } from "../src/eve.ts";
import { modelService as m } from "../src/models.ts";
import type { PlatformContext } from "../src/platform.ts";
import { publishedDoor } from "./fixtures.ts";
import { line, modeler, owner, sales, setup } from "./harness.ts";

const eve = { ...modeler, channel: "eve" as const };
const operator: PlatformContext = { userId: "op-luca", role: "platform-owner" };

describe("eve proposes, the engine decides (ADR 0002)", () => {
  it("tries a change on the draft without saving it", async () => {
    const db = await setup();
    const product = await m.createProduct(db, modeler, { configuratorId: await line(db), key: "porta", name: "Porta" });
    const add = { type: "attribute.add", attribute: { id: "larghezza", type: "integer", min: 1000, max: 8000 } };
    expect(await m.previewCommand(db, eve, product.id, add)).toMatchObject({ accepted: true });
    // Nothing was written: the draft has no change, and the same change still applies.
    expect((await m.getDraft(db, modeler, product.id)).commandCount).toBe(0);
    await m.applyCommand(db, modeler, product.id, add);
    expect(await m.previewCommand(db, eve, product.id, add)).toMatchObject({
      accepted: false,
      code: expect.any(String),
    });
  });

  it("says what the engine then finds in the draft", async () => {
    const db = await setup();
    const product = await m.createProduct(db, modeler, { configuratorId: await line(db), key: "porta", name: "Porta" });
    await m.applyCommand(db, modeler, product.id, {
      type: "attribute.add",
      attribute: { id: "larghezza", type: "integer", min: 1000, max: 8000 },
    });
    const broken = {
      type: "constraint.add",
      constraint: { id: "r_1", severity: "hard", expr: E.cmp("<=", E.ref("manca"), E.lit(1)), message: "x" },
    };
    // The command applies, but the engine finds the draft no longer publishable, and says where.
    expect(await m.previewCommand(db, eve, product.id, broken)).toMatchObject({
      accepted: true,
      publishable: false,
      diagnostics: [expect.objectContaining({ level: "error", code: "type_error", where: "constraint r_1" })],
    });
  });

  it("says what the change does: the elements, the test cases it breaks, the saved configurations it touches (F4.12.2)", async () => {
    const db = await setup();
    const { product, v1 } = await publishedDoor(db);
    await m.saveTestCase(db, modeler, product.id, {
      name: "acciaio 5 m",
      selections: { larghezza: 5000, manto: "acciaio" },
      expectation: { status: "valid" },
    });
    await m.saveTestCase(db, modeler, product.id, {
      name: "coibentato 7 m",
      selections: { larghezza: 7000, manto: "coibentato" },
      expectation: { status: "valid" },
    });
    for (const [larghezza, manto] of [
      [5000, "acciaio"],
      [4000, "acciaio"],
      [7000, "coibentato"],
    ] as const)
      await configurationService.save(db, sales, {
        versionId: v1.id,
        input: { name: `${manto} ${larghezza}`, selections: { larghezza, manto } },
        date: "2026-12-20",
      });
    // Steel now stops at 4.5 m: the 5 m test fails, one saved configuration of three comes out invalid.
    const tighter = {
      type: "constraint.update",
      constraint: {
        id: "acciaio_max",
        severity: "hard",
        expr: E.implies(E.eq("manto", "acciaio"), E.cmp("<=", E.ref("larghezza"), E.lit(4500))),
        message: "Il manto in acciaio arriva a 4,5 m",
      },
    };
    const preview = await m.previewCommand(db, eve, product.id, tighter);
    expect(preview).toMatchObject({
      accepted: true,
      publishable: true,
      effect: {
        changes: [{ change: "modified", kind: "constraint", id: "acciaio_max", fields: ["expr", "message"] }],
        tests: { total: 2, passed: 1, failing: [{ name: "acciaio 5 m" }] },
        configurations: { checked: 3, tried: true, touched: 1, invalid: 1, warned: 0 },
      },
    });
    // Nothing was written.
    expect((await m.getDraft(db, modeler, product.id)).commandCount).toBe(0);
  });

  it("puts its changes through the same review as the app's before anything is published (F4.12.3)", async () => {
    const db = await setup();
    const { product } = await publishedDoor(db);
    const rename = (label: string) => ({ type: "product.rename", label });
    await m.applyCommand(db, modeler, product.id, rename("Porta rivista"));
    await m.requestReview(db, modeler, product.id);
    await m.approve(db, owner, product.id);
    // eve's change after the approval: the approval covered another document, the draft is back to editing.
    const after = await m.applyCommand(db, { ...owner, channel: "eve" }, product.id, rename("Porta di eve"));
    expect(after.status).toBe("editing");
    await expect(m.publish(db, owner, product.id)).rejects.toMatchObject({ code: "conflict" });
    // Through review, as any change of the app's: then it is published.
    await m.requestReview(db, modeler, product.id);
    await m.approve(db, owner, product.id);
    const v2 = await m.publish(db, owner, product.id);
    expect(v2).toMatchObject({ document: { model: { label: "Porta di eve" } } });
  });

  it("is for people who can change models, while the tenant has eve on", async () => {
    const db = await setup();
    const product = await m.createProduct(db, modeler, { configuratorId: await line(db), key: "porta", name: "Porta" });
    const add = { type: "attribute.add", attribute: { id: "a", type: "boolean" } };
    await expect(m.previewCommand(db, { ...sales, channel: "eve" }, product.id, add)).rejects.toMatchObject({
      code: "forbidden",
    });
    await db
      .insert(schema.organization)
      .values({ id: modeler.organizationId, name: "Aurora", slug: "aurora", createdAt: new Date() })
      .onConflictDoNothing();
    await capabilityService.set(db, operator, modeler.organizationId, "eve", false);
    await expect(m.previewCommand(db, eve, product.id, add)).rejects.toMatchObject({ code: "forbidden" });
  });
});

describe("who an eve tool call acts for (F4.1)", () => {
  async function people() {
    const db = await setup();
    const at = new Date(Date.UTC(2026, 11, 22));
    await db.insert(schema.user).values([
      { id: "u-modeler", name: "Marco", email: "marco@valbrina.test" },
      { id: "u-gone", name: "Ex", email: "ex@valbrina.test", banned: true },
    ]);
    await db.insert(schema.organization).values([{ id: "org-a", name: "Valbrina", slug: "valbrina", createdAt: at }]);
    await db.insert(schema.member).values([
      { id: "m-modeler", organizationId: "org-a", userId: "u-modeler", role: "modeler", createdAt: at },
      { id: "m-gone", organizationId: "org-a", userId: "u-gone", role: "owner", createdAt: at },
    ]);
    return db;
  }

  it("reads the role from the membership and runs on the eve channel", async () => {
    const db = await people();
    expect(await eveContext(db, { userId: "u-modeler", organizationId: "org-a" })).toEqual({
      organizationId: "org-a",
      userId: "u-modeler",
      role: "modeler",
      channel: "eve",
    });
  });

  it("refuses a stranger, a banned person and a tenant with eve off", async () => {
    const db = await people();
    for (const caller of [
      { userId: "u-modeler", organizationId: "org-b" },
      { userId: "u-nobody", organizationId: "org-a" },
      { userId: "u-gone", organizationId: "org-a" },
    ])
      await expect(eveContext(db, caller)).rejects.toMatchObject({ code: "forbidden" });
    await capabilityService.set(db, operator, "org-a", "eve", false);
    await expect(eveContext(db, { userId: "u-modeler", organizationId: "org-a" })).rejects.toMatchObject({
      code: "forbidden",
    });
  });
});
