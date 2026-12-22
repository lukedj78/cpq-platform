// F2.10.2: a function the platform switched off is refused on the server, whatever the door (UI, API, eve, MCP).
import { schema } from "@cpq-platform/db";
import { describe, expect, it } from "vitest";
import { apiKeyService } from "../src/api-keys.ts";
import { capabilityService } from "../src/capabilities.ts";
import { modelService } from "../src/models.ts";
import type { PlatformContext } from "../src/platform.ts";
import { quoteService } from "../src/quotes.ts";
import { tenantService } from "../src/tenants.ts";
import { widgetService } from "../src/widget.ts";
import { code, ctx, line, modeler, owner, setup } from "./harness.ts";

const operator: PlatformContext = { userId: "op-luca", role: "platform-owner" };

async function tenant() {
  const db = await setup();
  await db
    .insert(schema.organization)
    .values({ id: "org-a", name: "Aurora Tende e Pergole", slug: "aurora-tende", createdAt: new Date() });
  return db;
}

describe("capabilities checked on the server (F2.10.2)", () => {
  it("API: no new key while the API is off, and existing keys stop working until it is back", async () => {
    const db = await tenant();
    const { key } = await apiKeyService.create(db, owner, { name: "ERP", environment: "live", scopes: ["configure"] });
    await capabilityService.set(db, operator, "org-a", "api", false);
    expect(await code(apiKeyService.verify(db, `Bearer ${key}`, "configure"))).toBe("forbidden");
    expect(
      await code(apiKeyService.create(db, owner, { name: "ERP 2", environment: "live", scopes: ["configure"] })),
    ).toBe("forbidden");
    await capabilityService.set(db, operator, "org-a", "api", true);
    expect(await code(apiKeyService.verify(db, `Bearer ${key}`, "configure"))).toBe("ok");
  });

  it("CPQ: no quote while CPQ is off", async () => {
    const db = await tenant();
    await capabilityService.set(db, operator, "org-a", "cpq", false);
    const err = await quoteService
      .create(db, owner, { configurationId: "c1", date: "2026-12-22", issuer: { name: "Aurora" } })
      .catch((e) => e);
    expect(err).toMatchObject({ code: "forbidden", details: { capability: "cpq" } });
  });

  it("eve and MCP: a model change from those doors is refused while they are off; the UI still works", async () => {
    const db = await tenant();
    const product = await modelService.createProduct(db, modeler, {
      configuratorId: await line(db),
      key: "porta",
      name: "Porta",
    });
    const add = { type: "attribute.add", attribute: { id: "larghezza", type: "integer", min: 1, max: 9 } };
    await capabilityService.set(db, operator, "org-a", "eve", false);
    expect(await code(modelService.applyCommand(db, { ...modeler, channel: "eve" }, product.id, add))).toBe(
      "forbidden",
    );
    expect(await code(modelService.applyCommand(db, { ...modeler, channel: "mcp" }, product.id, add))).toBe(
      "forbidden",
    );
    expect(await code(modelService.applyCommand(db, modeler, product.id, add))).toBe("ok");
  });

  it("widget: unavailable to visitors and to every site while the widget is off", async () => {
    const db = await tenant();
    await widgetService.saveSettings(db, owner, {
      enabled: true,
      showPrice: true,
      productIds: [],
      allowedDomains: ["www.aurora.example"],
    });
    expect(await widgetService.frameAncestors(db, "aurora-tende")).toEqual(["https://www.aurora.example"]);
    await capabilityService.set(db, operator, "org-a", "widget", false);
    expect(await widgetService.frameAncestors(db, "aurora-tende")).toEqual([]);
    const err = await widgetService
      .load(db, { organizationSlug: "aurora-tende", productKey: "porta", date: "2026-12-22" })
      .catch((e) => e);
    expect(err).toMatchObject({ code: "not_found", details: { reason: "disabled" } });
  });

  it("a suspended tenant has every function off, and gets them back when reactivated", async () => {
    const db = await tenant();
    await tenantService.update(db, operator, "org-a", { status: "suspended", reason: "Contratto scaduto" });
    expect((await capabilityService.of(db, "org-a")).filter((c) => c.enabled)).toEqual([]);
    expect(await code(capabilityService.require(db, "org-a", "cpq"))).toBe("forbidden");
    await tenantService.update(db, operator, "org-a", { status: "active" });
    expect(await capabilityService.enabled(db, "org-a", "cpq")).toBe(true);
  });

  it("a tenant's own role cannot switch a function", async () => {
    const db = await tenant();
    const asTenant = { userId: ctx("u-owner", "owner").userId, role: "user" } as PlatformContext;
    expect(await code(capabilityService.set(db, asTenant, "org-a", "mcp", true))).toBe("forbidden");
  });
});
