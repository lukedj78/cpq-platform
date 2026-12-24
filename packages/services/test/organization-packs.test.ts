import { schema, withTenant } from "@cpq-platform/db";
import { describe, expect, it } from "vitest";
import { configuratorService } from "../src/configurators.ts";
import { installPackTables } from "../src/data-tables.ts";
import { modelService } from "../src/models.ts";
import { organizationPackService as service } from "../src/organization-packs.ts";
import { type PublishedPack, packInUse } from "../src/packs.ts";
import { code, ctx, modeler, owner, setup } from "./harness.ts";

const PACK = "tende-pergole";

describe("the organization's packs (C20, C30)", () => {
  it("installs a pack with its tables, takes it away without touching what came from it", async () => {
    const db = await setup();
    const pack = async (c = owner) => (await service.list(db, c)).find((p) => p.id === PACK);
    expect(await code(service.list(db, modeler))).toBe("forbidden");
    expect(await pack()).toMatchObject({ installed: false, update: null });

    const done = await service.install(db, owner, PACK);
    // The packs in the repository hold no table of their own yet: installPackTables is tested below.
    expect(done.tables).toBe(0);
    const mine = await pack();
    expect(mine).toMatchObject({ installed: true, version: done.version });
    expect(mine?.contents.templates.length).toBeGreaterThan(1);
    // Twice changes nothing, and another organization has none of it.
    expect(await service.install(db, owner, PACK)).toEqual({ version: done.version, tables: 0 });
    expect(await pack(ctx("u-other", "owner", "org-b"))).toMatchObject({ installed: false });

    const line = await configuratorService.create(db, owner, { name: "Pergole", sector: PACK });
    const product = await modelService.createFromPack(db, owner, { configuratorId: line.id, packId: `${PACK}/pb_300` });
    await service.uninstall(db, owner, PACK);
    expect(await pack()).toMatchObject({ installed: false });
    expect((await modelService.listPacks(db, owner)).some((p) => p.sector === PACK)).toBe(false);
    expect((await modelService.listProductSummaries(db, owner)).map((p) => p.id)).toEqual([product.id]);
    // Its name stays known, for the tables and products that came from it.
    expect((await service.names(db, owner)).get(PACK)).toBe("Tende e pergole");
    const log = await withTenant(db, { organizationId: "org-a" }, (tx) => tx.select().from(schema.auditLog));
    expect(
      log
        .map((e) => e.action)
        .filter((a) => a.startsWith("pack."))
        .sort(),
    ).toEqual(["pack.installed", "pack.removed"]);
  });

  it("a pack never chosen is installed once a configurator came from it", async () => {
    const db = await setup();
    await configuratorService.create(db, owner, { name: "Pergole", sector: PACK });
    expect(await service.get(db, owner, PACK)).toMatchObject({ installed: true, update: null, news: null });
  });

  it("stays at the version installed until it updates, then says what is new", async () => {
    const db = await setup();
    await withTenant(db, { organizationId: "org-a" }, (tx) =>
      tx.insert(schema.organizationPacks).values({
        organizationId: "org-a",
        packId: PACK,
        version: 7,
        installed: true,
        updatedBy: "u-owner",
      }),
    );
    const before = await service.get(db, owner, PACK);
    expect(before.version).toBe(7);
    expect(before.update).toBeGreaterThan(7);
    expect(before.news).not.toBeNull();
    expect((await modelService.listPacks(db, owner)).find((p) => p.sector === PACK)?.version).toBe(7);
    await service.install(db, owner, PACK);
    expect(await service.get(db, owner, PACK)).toMatchObject({ version: before.update, update: null });
  });

  it("brings the tables the organization lacks and leaves the ones it has", async () => {
    const db = await setup();
    const table = (id: string, price: number) => ({
      id,
      label: id,
      keys: [{ id: "codice", label: "Codice", match: "exact" as const }],
      columns: [{ id: "prezzo", label: "Prezzo" }],
      rows: [{ keys: ["a"], values: [price] }],
    });
    const install = (tables: ReturnType<typeof table>[]) =>
      withTenant(db, { organizationId: "org-a" }, (tx) => installPackTables(tx, owner, PACK, tables));
    expect(await install([table("colori", 1), table("tessuti", 1), table("colori", 2)])).toBe(2);
    expect(await install([table("colori", 9), table("zone", 1)])).toBe(1);
    const rows = await withTenant(db, { organizationId: "org-a" }, (tx) => tx.select().from(schema.dataTables));
    expect(rows.map((r) => [r.name, r.rows, r.sourcePack]).sort()).toEqual([
      ["colori", [["a", 1]], PACK],
      ["tessuti", [["a", 1]], PACK],
      ["zone", [["a", 1]], PACK],
    ]);
  });

  it("falls back to the newest when the version it had was withdrawn", () => {
    const v = (version: number): PublishedPack => ({
      packId: "x",
      name: "X",
      description: null,
      version,
      products: [],
    });
    expect(packInUse([v(3), v(1)], 1)?.version).toBe(1);
    expect(packInUse([v(3), v(1)], 2)?.version).toBe(3);
    expect(packInUse([v(3), v(1)], undefined)?.version).toBe(3);
    expect(packInUse([], 1)).toBeUndefined();
  });
});
