import { schema } from "@cpq-platform/db";
import { E } from "@cpq-platform/engine";
import { describe, expect, it } from "vitest";
import { capabilityService } from "../src/capabilities.ts";
import { eveContext } from "../src/eve.ts";
import { modelService as m } from "../src/models.ts";
import type { PlatformContext } from "../src/platform.ts";
import { line, modeler, sales, setup } from "./harness.ts";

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
    expect(await m.previewCommand(db, eve, product.id, broken)).toEqual({
      accepted: true,
      publishable: false,
      diagnostics: [expect.objectContaining({ level: "error", code: "type_error", where: "constraint r_1" })],
    });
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
