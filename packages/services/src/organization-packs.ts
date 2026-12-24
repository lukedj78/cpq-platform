/**
 * The organization's industry packs (boards C20 and C30): which it installed, at which version, what each brings and
 * what a newer version changes. Installing brings the pack's data tables and offers its templates to new products;
 * updating moves new products to the newer templates, while a product that exists has its own update (D45, D46), so
 * nothing the organization changed is touched. Taking a pack away hides its templates; products and tables stay.
 *
 * An organization that never chose: a pack is installed when one of its configurators or products came from it.
 */
import { type Db, schema, withTenant } from "@cpq-platform/db";
import { type DraftDocument, packElements, sameElement } from "@cpq-platform/engine";
import { isNotNull } from "drizzle-orm";
import { recordAudit } from "./audit.ts";
import { assertCan, type ServiceContext, ServiceError } from "./context.ts";
import { installPackTables } from "./data-tables.ts";
import { type PublishedPack, packChoices, packInUse, publishedPacks } from "./packs.ts";

const { configurators, organizationPacks, products } = schema;

export interface PackContents {
  templates: string[];
  /** The names of its data tables, each once. */
  tables: string[];
  /** Rules and constraints across its templates, in words where they have them. */
  rules: (string | Record<string, string>)[];
  /** The templates that come with a 2D drawing. */
  drawings: string[];
}

export interface OrganizationPack {
  id: string;
  name: string;
  description: string | null;
  installed: boolean;
  /** The version installed, or the one "Installa" would bring. */
  version: number;
  /** The newer version it can move to; null when it has the newest, or none is installed. */
  update: number | null;
  contents: PackContents;
}

export interface OrganizationPackDetail extends OrganizationPack {
  /** What the newer version adds or changes; null without one. */
  news: { templates: number; rules: number } | null;
}

function contentsOf(pack: PublishedPack): PackContents {
  const models = pack.products.map((p) => p.document.model);
  return {
    templates: models.map((m) => m.label),
    tables: [...new Set(models.flatMap((m) => m.tables.map((t) => t.id)))],
    rules: models.flatMap((m) => [...m.rules, ...m.constraints].map((r) => ("message" in r && r.message) || r.id)),
    drawings: models.filter((m) => m.drawing).map((m) => m.label),
  };
}

/** Templates and rules the newer version has that the other lacks, or has otherwise. */
function newsOf(from: PublishedPack, to: PublishedPack) {
  const before = new Map(from.products.map((p) => [p.id, p.document] as const));
  let templates = 0;
  let rules = 0;
  for (const p of to.products) {
    const old: DraftDocument | undefined = before.get(p.id);
    if (!old || !sameElement(old, p.document)) templates++;
    const had = old ? packElements(old) : new Map();
    for (const [key, e] of packElements(p.document))
      if ((e.kind === "rule" || e.kind === "constraint") && !sameElement(had.get(key)?.value, e.value)) rules++;
  }
  return { templates, rules };
}

/** The packs its products and configurators came from, with the newest version among the products (0: none yet). */
async function usedPacks(db: Db, ctx: ServiceContext): Promise<Map<string, number>> {
  return withTenant(db, { organizationId: ctx.organizationId, readOnly: ctx.readOnly === true }, async (tx) => {
    const used = new Map<string, number>();
    for (const { sector } of await tx.select({ sector: configurators.sector }).from(configurators))
      if (sector) used.set(sector, 0);
    for (const { source } of await tx
      .selectDistinct({ source: products.sourcePack })
      .from(products)
      .where(isNotNull(products.sourcePack))) {
      const [id = "", version] = (source ?? "").split("@");
      used.set(id, Math.max(used.get(id) ?? 0, Number(version) || 0));
    }
    return used;
  });
}

async function read(db: Db, ctx: ServiceContext) {
  const [published, choices, used] = await Promise.all([
    publishedPacks(db, ctx.organizationId),
    packChoices(db, ctx.organizationId),
    usedPacks(db, ctx),
  ]);
  return [...published.values()].flatMap((versions) => {
    const [newest] = versions;
    if (!newest) return [];
    const choice = choices.get(newest.packId);
    const installed = choice?.installed ?? used.has(newest.packId);
    const mine = installed ? packInUse(versions, choice?.version ?? (used.get(newest.packId) || undefined)) : newest;
    const pack = mine ?? newest;
    const view: OrganizationPack = {
      id: pack.packId,
      name: pack.name,
      description: newest.description,
      installed,
      version: pack.version,
      update: installed && pack.version < newest.version ? newest.version : null,
      contents: contentsOf(pack),
    };
    return [{ view, pack, newest }];
  });
}

async function one(db: Db, ctx: ServiceContext, packId: string) {
  const found = (await read(db, ctx)).find((p) => p.view.id === packId);
  if (!found) throw new ServiceError("not_found", `no pack "${packId}"`);
  return found;
}

export const organizationPackService = {
  /** Board C20: the packs it may use, the installed ones first, then the ones with more templates. */
  async list(db: Db, ctx: ServiceContext): Promise<OrganizationPack[]> {
    assertCan(ctx, "organization:update");
    return (await read(db, ctx))
      .map((p) => p.view)
      .sort(
        (a, b) =>
          Number(b.installed) - Number(a.installed) ||
          b.contents.templates.length - a.contents.templates.length ||
          a.name.localeCompare(b.name, "it"),
      );
  },

  /** Board C30: one pack, with what its newer version changes. */
  async get(db: Db, ctx: ServiceContext, packId: string): Promise<OrganizationPackDetail> {
    assertCan(ctx, "organization:update");
    const { view, pack, newest } = await one(db, ctx, packId);
    return { ...view, news: view.update === null ? null : newsOf(pack, newest) };
  },

  /** Each pack's name, whether the organization still has it or not: what its tables and products came from. */
  async names(db: Db, ctx: ServiceContext): Promise<Map<string, string>> {
    assertCan(ctx, "model:read");
    const published = await publishedPacks(db, ctx.organizationId);
    return new Map([...published].map(([id, versions]) => [id, versions[0]?.name ?? id]));
  },

  /** "Installa" and "Aggiorna": the newest version, with the data tables the organization lacks. */
  async install(db: Db, ctx: ServiceContext, packId: string): Promise<{ version: number; tables: number }> {
    assertCan(ctx, "organization:update");
    const { view, newest } = await one(db, ctx, packId);
    if (view.installed && view.update === null) return { version: view.version, tables: 0 };
    return withTenant(db, ctx, async (tx) => {
      const values = { version: newest.version, installed: true, updatedBy: ctx.userId, updatedAt: new Date() };
      await tx
        .insert(organizationPacks)
        .values({ organizationId: ctx.organizationId, packId, ...values })
        .onConflictDoUpdate({ target: [organizationPacks.organizationId, organizationPacks.packId], set: values });
      const tables = await installPackTables(
        tx,
        ctx,
        packId,
        newest.products.flatMap((p) => p.document.model.tables),
      );
      await recordAudit(tx, ctx, {
        action: view.installed ? "pack.updated" : "pack.installed",
        subject: { type: "pack", id: packId, label: newest.name },
        details: { version: newest.version, tables },
      });
      return { version: newest.version, tables };
    });
  },

  /** "Disinstalla": its templates are no longer offered; the products and the tables that came from it stay. */
  async uninstall(db: Db, ctx: ServiceContext, packId: string): Promise<void> {
    assertCan(ctx, "organization:update");
    const { view } = await one(db, ctx, packId);
    if (!view.installed) return;
    await withTenant(db, ctx, async (tx) => {
      const values = { version: view.version, installed: false, updatedBy: ctx.userId, updatedAt: new Date() };
      await tx
        .insert(organizationPacks)
        .values({ organizationId: ctx.organizationId, packId, ...values })
        .onConflictDoUpdate({ target: [organizationPacks.organizationId, organizationPacks.packId], set: values });
      await recordAudit(tx, ctx, {
        action: "pack.removed",
        subject: { type: "pack", id: packId, label: view.name },
        details: { version: view.version },
      });
    });
  },
};
