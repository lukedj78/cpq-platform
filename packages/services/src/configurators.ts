/**
 * Configurators (wireframes D43, D44): a tenant's product lines (Pergole, Serramenti, Mobili). Each starts from an
 * Industry Pack sector (ADR 0011) or from nothing, and holds products with their own versions.
 */
import { type Db, schema, type Tx, withTenant } from "@cpq-platform/db";
import { asc, eq, max } from "drizzle-orm";
import { recordAudit } from "./audit.ts";
import { assertCan, type ServiceContext, ServiceError } from "./context.ts";
import { packCatalogue } from "./packs.ts";

const { configurators, products, modelVersions, modelDrafts } = schema;

const tenant = <T>(db: Db, ctx: ServiceContext, fn: (tx: Tx) => Promise<T>) =>
  withTenant(db, { organizationId: ctx.organizationId, readOnly: ctx.readOnly === true }, fn);

/** An Industry Pack a configurator can start from (D44, B11), with what it brings. */
export interface SectorView {
  id: string;
  name: string;
  /** Its product templates. */
  templates: number;
  /** Data tables across its templates. */
  tables: number;
  /** Rules and constraints across its templates. */
  rules: number;
}

/**
 * The Industry Pack sectors a tenant can start a configurator from: the packs it may use (P31), at their latest
 * published version, the uploaded ones as well as those in the repository.
 */
async function sectorsOf(db: Db, organizationId: string): Promise<SectorView[]> {
  const by = new Map<string, SectorView>();
  for (const p of await packCatalogue(db, organizationId)) {
    const s = by.get(p.packId) ?? { id: p.packId, name: p.packName, templates: 0, tables: 0, rules: 0 };
    s.templates += 1;
    s.tables += p.document.model.tables.length;
    s.rules += p.document.model.rules.length + p.document.model.constraints.length;
    by.set(p.packId, s);
  }
  return [...by.values()].sort((a, b) => a.name.localeCompare(b.name, "it"));
}

export interface ConfiguratorView {
  id: string;
  name: string;
  sector: string | null;
  createdAt: Date;
  /** When one of its products last changed (created, edited, published); its own creation while it has none. */
  updatedAt: Date;
  /** Its products, the most recently changed first. */
  products: { id: string; key: string; name: string; published: number | null; updatedAt: Date }[];
}

export const configuratorService = {
  /** Boards D44 and B11: the Industry Packs this tenant can start a configurator from. */
  async sectors(db: Db, ctx: ServiceContext): Promise<SectorView[]> {
    assertCan(ctx, "model:read");
    return sectorsOf(db, ctx.organizationId);
  },

  /** Wireframe D43: every configurator, oldest first, with its products and their latest published version. */
  async list(db: Db, ctx: ServiceContext): Promise<ConfiguratorView[]> {
    assertCan(ctx, "model:read");
    return tenant(db, ctx, async (tx) => {
      const rows = await tx.select().from(configurators).orderBy(asc(configurators.createdAt), asc(configurators.name));
      const [items, versions, drafts] = await Promise.all([
        tx
          .select({
            id: products.id,
            key: products.key,
            name: products.name,
            configuratorId: products.configuratorId,
            createdAt: products.createdAt,
          })
          .from(products),
        tx
          .select({
            productId: modelVersions.productId,
            number: max(modelVersions.number),
            at: max(modelVersions.publishedAt),
          })
          .from(modelVersions)
          .groupBy(modelVersions.productId),
        tx.select({ productId: modelDrafts.productId, at: modelDrafts.updatedAt }).from(modelDrafts),
      ]);
      const lines = items
        .map((p) => {
          const v = versions.find((x) => x.productId === p.id);
          const d = drafts.find((x) => x.productId === p.id);
          const times = [p.createdAt, d?.at, v?.at].filter((t): t is Date => t instanceof Date);
          const updatedAt = new Date(Math.max(...times.map((t) => t.getTime())));
          return { ...p, published: v?.number ?? null, updatedAt };
        })
        .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime() || a.name.localeCompare(b.name));
      return rows.map((c) => {
        const own = lines.filter((p) => p.configuratorId === c.id);
        return {
          id: c.id,
          name: c.name,
          sector: c.sector,
          createdAt: c.createdAt,
          updatedAt: own[0]?.updatedAt ?? c.createdAt,
          products: own.map(({ id, key, name, published, updatedAt }) => ({ id, key, name, published, updatedAt })),
        };
      });
    });
  },

  /** Wireframe D44: a new product line, from an Industry Pack sector or (sector null) from scratch. */
  async create(db: Db, ctx: ServiceContext, p: { name: string; sector: string | null }) {
    assertCan(ctx, "model:edit");
    const name = p.name.trim();
    if (!name) throw new ServiceError("invalid", "name is required");
    if (p.sector !== null && !(await sectorsOf(db, ctx.organizationId)).some((s) => s.id === p.sector))
      throw new ServiceError("not_found", `no Industry Pack sector "${p.sector}"`);
    return tenant(db, ctx, async (tx) => {
      const [existing] = await tx
        .select({ id: configurators.id })
        .from(configurators)
        .where(eq(configurators.name, name));
      if (existing) throw new ServiceError("conflict", `a configurator named "${name}" already exists`);
      const [row] = await tx
        .insert(configurators)
        .values({ organizationId: ctx.organizationId, name, sector: p.sector, createdBy: ctx.userId })
        .returning();
      if (!row) throw new ServiceError("conflict", "configurator not saved");
      await recordAudit(tx, ctx, {
        action: "configurator.created",
        subject: { type: "configurator", id: row.id, label: row.name },
        details: { sector: row.sector },
      });
      return row;
    });
  },
};

/** The configurator a product goes into, read inside the caller's transaction; not_found outside this tenant. */
export async function configuratorOf(tx: Tx, id: string) {
  const [c] = await tx.select().from(configurators).where(eq(configurators.id, id));
  if (!c) throw new ServiceError("not_found", "configurator not found");
  return c;
}
