// Industry packs loaded as data (ADR 0017, boards P6, P9, P27-P30): upload, validate, publish,
// withdraw; tenants start only from published versions, and a published version never changes.
import { schema } from "@cpq-platform/db";
import { builtInPacks } from "@cpq-platform/engine/packs";
import { sql } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { configuratorService } from "../src/configurators.ts";
import { ServiceError } from "../src/context.ts";
import { modelService as m } from "../src/models.ts";
import { packUpdateService } from "../src/pack-updates.ts";
import { packCatalogue, platformPackService as packs } from "../src/packs.ts";
import type { PlatformContext } from "../src/platform.ts";
import { code, ctx, line, modeler, setup } from "./harness.ts";

const op: PlatformContext = { userId: "op-luca", role: "platform-owner" };
const support: PlatformContext = { userId: "op-anna", role: "support" };
const date = "2026-12-20";
const walks = 30;

const pergola = builtInPacks.find((p) => p.id === "tende-pergole")!;
/** The version uploaded after the built-in one. */
const NEXT = pergola.version + 1;
/** The built-in pergola pack as an upload, with another version number and optional changes. */
function upload(version: number, change?: (files: Record<string, string>) => void): Record<string, string> {
  const files = { ...pergola.files };
  files["pack.json"] = JSON.stringify({ ...JSON.parse(files["pack.json"]!), version });
  change?.(files);
  return files;
}
const editJson = (files: Record<string, string>, name: string, fn: (j: any) => void) => {
  const j = JSON.parse(files[name]!);
  fn(j);
  files[name] = JSON.stringify(j);
};
const brokenPrices = (files: Record<string, string>) =>
  editJson(files, "tenda_pergola.prices.json", (j) => {
    j[0].rules[0].when = { k: "ref", id: "non_esiste" };
  });

async function seeded() {
  const db = await setup();
  await db.insert(schema.organization).values([
    { id: "org-a", name: "Aurora", slug: "aurora", createdAt: new Date() },
    { id: "org-b", name: "Ferri", slug: "ferri", createdAt: new Date() },
  ]);
  return db;
}

describe("platform packs", () => {
  it("the built-in packs are listed as published, and only operators with pack rights see them", async () => {
    const db = await seeded();
    const list = await packs.list(db, op);
    expect(list.map((p) => [p.id, p.builtIn, p.published, p.latest.status])).toEqual(
      builtInPacks.map((b) => [b.id, true, b.version, "published"]),
    );
    expect(await code(packs.list(db, support))).toBe("forbidden");
    expect(await code(packs.upload(db, support, upload(NEXT), { date, walks }))).toBe("forbidden");
  });

  it("a built-in version cannot be overwritten: the upload must raise the version", async () => {
    const db = await seeded();
    expect(await code(packs.upload(db, op, upload(pergola.version), { date, walks }))).toBe("conflict");
  });

  it("a broken upload lands as a draft with its report, and can never be published", async () => {
    const db = await seeded();
    const r = await packs.upload(db, op, upload(NEXT, brokenPrices), { date, walks });
    expect(r.report.ok).toBe(false);
    expect(r.report.findings.some((f) => f.check === "prices.references")).toBe(true);
    const detail = await packs.get(db, op, "tende-pergole");
    expect(detail.builtIn).toBe(false);
    expect(detail.latest).toMatchObject({ version: NEXT, status: "draft", ok: false });
    expect(await code(packs.publish(db, op, "tende-pergole", NEXT, { date, walks }))).toBe("invalid");
    // Below the services too: the database refuses to publish a failed report.
    await expect(
      db.execute(
        sql`update industry_pack_versions set status = 'published', published_by = 'x', published_at = now() where version = ${NEXT}`,
      ),
    ).rejects.toThrow();
    // The catalogue still offers the built-in v1 only while no version was decided in the database.
    expect((await packCatalogue(db, "org-a")).find((p) => p.packId === "tende-pergole")?.version).toBe(pergola.version);
  });

  it("not a pack at all: refused before anything is stored", async () => {
    const db = await seeded();
    const e = await packs.upload(db, op, { "readme.json": "{}" }, { date, walks }).catch((x) => x);
    expect(e).toBeInstanceOf(ServiceError);
    expect((e as ServiceError).code).toBe("invalid");
    expect(await db.select().from(schema.industryPacks)).toEqual([]);
  });

  it("upload, correct, publish: tenants start from v2, keep their copy, and the version is frozen", async () => {
    const db = await seeded();
    await packs.upload(db, op, upload(NEXT, brokenPrices), { date, walks });
    const fixed = await packs.upload(db, op, upload(NEXT), { date, walks }); // replaces the draft
    expect(fixed.report.ok).toBe(true);
    await packs.publish(db, op, "tende-pergole", NEXT, { date, walks });

    const entry = (await packCatalogue(db, "org-a")).find((p) => p.id === "tende-pergole/tenda_pergola")!;
    expect([entry.id, entry.version, entry.source]).toEqual([
      "tende-pergole/tenda_pergola",
      NEXT,
      `tende-pergole@${NEXT}`,
    ]);
    const product = await m.createFromPack(db, modeler, { configuratorId: await line(db), packId: entry.id });
    expect(product.sourcePack).toBe(`tende-pergole@${NEXT}`);
    const orgB = ctx("u-b", "owner", "org-b");
    await m.createFromPack(db, orgB, { configuratorId: await line(db, null, orgB), packId: entry.id });
    expect((await packs.get(db, op, "tende-pergole")).tenants).toBe(2);

    // Frozen: neither the service nor a direct write can change or delete it.
    expect(await code(packs.upload(db, op, upload(NEXT), { date, walks }))).toBe("conflict");
    await expect(
      db.execute(sql`update industry_pack_versions set files = '{}'::jsonb where version = ${NEXT}`),
    ).rejects.toThrow();
    await expect(db.execute(sql`delete from industry_pack_versions where version = ${NEXT}`)).rejects.toThrow();

    // Withdrawn: new tenants no longer see it; existing products do not change.
    expect(await code(packs.withdraw(db, op, "tende-pergole", NEXT, " "))).toBe("invalid");
    await packs.withdraw(db, op, "tende-pergole", NEXT, "Sostituita da una versione corretta");
    expect((await packCatalogue(db, "org-a")).some((p) => p.packId === "tende-pergole")).toBe(false);
    expect((await m.getDraft(db, modeler, product.id)).publishable).toBe(true);
    expect(await code(packs.upload(db, op, upload(NEXT), { date, walks }))).toBe("conflict");
  });

  it("warnings must be confirmed at publish", async () => {
    const db = await seeded();
    const files = upload(NEXT, (f) =>
      editJson(f, "tenda_pergola.prices.json", (j) => {
        for (const l of j) l.validFrom = "2030-01-01";
        for (const l of j) delete l.validTo;
      }),
    );
    const r = await packs.upload(db, op, files, { date, walks });
    expect(r.report.ok).toBe(true);
    expect(r.report.findings.map((f) => f.code)).toEqual(["no_list_today"]);
    expect(await code(packs.publish(db, op, "tende-pergole", NEXT, { date, walks }))).toBe("invalid");
    await packs.publish(db, op, "tende-pergole", NEXT, { date, walks, confirmWarnings: true });
    expect((await packs.get(db, op, "tende-pergole")).published).toBe(NEXT);
  });

  it("a new pack that is never published can be discarded", async () => {
    const db = await seeded();
    const files = upload(1, (f) => {
      f["pack.json"] = JSON.stringify({ ...JSON.parse(f["pack.json"]!), id: "pergole-bis", name: "Pergole bis" });
    });
    await packs.upload(db, op, files, { date, walks });
    expect((await packs.list(db, op)).map((p) => p.id)).toContain("pergole-bis");
    await packs.discard(db, op, "pergole-bis", 1);
    expect((await packs.list(db, op)).map((p) => p.id)).not.toContain("pergole-bis");
  });

  it("a pack limited to chosen tenants: the others stop seeing it, their products stay (P31)", async () => {
    const db = await seeded();
    const before = await packs.access(db, op, "tende-pergole");
    expect(before).toEqual({
      audience: "all",
      tenants: [
        { id: "org-a", name: "Aurora", chosen: false, versions: [] },
        { id: "org-b", name: "Ferri", chosen: false, versions: [] },
      ],
    });
    // org-a makes a product from v1 before the pack is limited.
    const product = await m.createFromPack(db, modeler, {
      configuratorId: await line(db),
      packId: "tende-pergole/tenda_pergola",
    });
    const dearer = (f: Record<string, string>) =>
      editJson(f, "tenda_pergola.prices.json", (j) => {
        const r = j[0].rules.find((x: { id: string }) => x.id === "mq_tende");
        r.amount = String(BigInt(r.amount) + 200n);
      });
    await packs.upload(db, op, upload(NEXT, dearer), { date, walks });
    await packs.publish(db, op, "tende-pergole", NEXT, { date, walks });
    expect(await packUpdateService.available(db, modeler, product.id)).not.toBeNull();

    expect(await code(packs.setAccess(db, support, "tende-pergole", { audience: "all", tenantIds: [] }))).toBe(
      "forbidden",
    );
    expect(await code(packs.setAccess(db, op, "nope", { audience: "all", tenantIds: [] }))).toBe("not_found");
    expect(await code(packs.setAccess(db, op, "tende-pergole", { audience: "selected", tenantIds: [] }))).toBe(
      "invalid",
    );
    expect(await code(packs.setAccess(db, op, "tende-pergole", { audience: "selected", tenantIds: ["org-x"] }))).toBe(
      "invalid",
    );

    const limited = await packs.setAccess(db, op, "tende-pergole", { audience: "selected", tenantIds: ["org-b"] });
    expect(limited.audience).toBe("selected");
    expect(limited.tenants.map((t) => [t.id, t.chosen, t.versions])).toEqual([
      ["org-a", false, [pergola.version]],
      ["org-b", true, []],
    ]);
    expect((await packCatalogue(db, "org-a")).some((p) => p.packId === "tende-pergole")).toBe(false);
    expect((await packCatalogue(db, "org-b")).some((p) => p.packId === "tende-pergole")).toBe(true);
    expect((await packCatalogue(db, "org-a")).some((p) => p.packId === "serramenti")).toBe(true);
    expect(
      await code(
        m.createFromPack(db, ctx("u-m2", "modeler"), {
          configuratorId: await line(db),
          packId: "tende-pergole/tenda_pergola",
        }),
      ),
    ).toBe("not_found");
    // Nor can it start a configurator from it (D44, B11).
    expect((await configuratorService.sectors(db, modeler)).map((x) => x.id)).toEqual(["serramenti"]);
    expect(await code(configuratorService.create(db, modeler, { name: "Tende", sector: "tende-pergole" }))).toBe(
      "not_found",
    );
    // The product org-a already has keeps working, without the new version.
    expect((await m.getDraft(db, modeler, product.id)).publishable).toBe(true);
    expect(await packUpdateService.available(db, modeler, product.id)).toBeNull();
    const [audit] = (await db.select().from(schema.platformAuditLog)).filter((r) => r.action === "pack.access");
    expect(audit).toMatchObject({
      actorId: "op-luca",
      action: "pack.access",
      details: { packId: "tende-pergole", audience: "selected", from: "all", added: ["org-b"], removed: [] },
    });

    // Back to every tenant: the choice is kept for next time.
    const open = await packs.setAccess(db, op, "tende-pergole", { audience: "all", tenantIds: [] });
    expect(open.audience).toBe("all");
    expect(open.tenants.find((t) => t.id === "org-b")?.chosen).toBe(true);
    expect((await packCatalogue(db, "org-a")).some((p) => p.packId === "tende-pergole")).toBe(true);
    expect(await packUpdateService.available(db, modeler, product.id)).not.toBeNull();
  });
});
