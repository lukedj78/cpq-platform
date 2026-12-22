/**
 * Configurators (wireframes D43, D44): a tenant's product lines (Pergole, Serramenti, Mobili). Each starts from an
 * Industry Pack sector (ADR 0011) or from nothing, and holds products with their own versions.
 */
import { type Db, schema, type Tx, withTenant } from "@cpq-platform/db";
import { and, asc, count, eq, inArray, isNotNull, isNull, max, sql } from "drizzle-orm";
import { recordAudit } from "./audit.ts";
import { assertCan, type ServiceContext, ServiceError } from "./context.ts";
import { packCatalogue } from "./packs.ts";

const { configurators, products, modelVersions, modelDrafts, configurations, quotes, widgetSettings } = schema;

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
  /** Archived (D47): when and by whom (their name), null while in use. */
  archived: { at: Date; by: string | null } | null;
}

/** What archiving or deleting a configurator touches (D47): shown before it is confirmed. */
export interface ConfiguratorContents {
  products: number;
  /** Products with at least one published version; the others are still drafts. */
  published: number;
  configurations: number;
  quotes: number;
  /** Its products the site's widget offers: archiving takes them off the site. */
  onWidget: number;
}

export const configuratorService = {
  /** Boards D44 and B11: the Industry Packs this tenant can start a configurator from. */
  async sectors(db: Db, ctx: ServiceContext): Promise<SectorView[]> {
    assertCan(ctx, "model:read");
    return sectorsOf(db, ctx.organizationId);
  },

  /**
   * Wireframe D43: every configurator in use, oldest first, with its products and their latest published version;
   * `archived`: the archived ones instead (D43's «Archiviati»).
   */
  async list(db: Db, ctx: ServiceContext, opts: { archived?: boolean } = {}): Promise<ConfiguratorView[]> {
    assertCan(ctx, "model:read");
    return tenant(db, ctx, async (tx) => {
      const rows = await tx
        .select()
        .from(configurators)
        .where(opts.archived ? isNotNull(configurators.archivedAt) : isNull(configurators.archivedAt))
        .orderBy(asc(configurators.createdAt), asc(configurators.name));
      const people = rows.some((c) => c.archivedBy)
        ? await tx
            .select({ id: schema.user.id, name: schema.user.name, email: schema.user.email })
            .from(schema.member)
            .innerJoin(schema.user, eq(schema.member.userId, schema.user.id))
            .where(eq(schema.member.organizationId, ctx.organizationId))
        : [];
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
          archived: c.archivedAt ? { at: c.archivedAt, by: who(people.find((u) => u.id === c.archivedBy)) } : null,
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

  /** Board D47: what a configurator holds, shown before archiving or deleting it. */
  async contents(db: Db, ctx: ServiceContext, id: string): Promise<ConfiguratorContents> {
    assertCan(ctx, "model:read");
    return tenant(db, ctx, async (tx) => {
      await configuratorOf(tx, id);
      const own = await tx.select({ id: products.id }).from(products).where(eq(products.configuratorId, id));
      const ids = own.map((p) => p.id);
      if (ids.length === 0) return { products: 0, published: 0, configurations: 0, quotes: 0, onWidget: 0 };
      const [published, made, quoted, [widget]] = await Promise.all([
        tx
          .selectDistinct({ id: modelVersions.productId })
          .from(modelVersions)
          .where(inArray(modelVersions.productId, ids)),
        tx.select({ n: count() }).from(configurations).where(inArray(configurations.productId, ids)),
        tx
          .select({ n: count() })
          .from(quotes)
          .where(
            and(
              inArray(quotes.productId, ids),
              sql`not exists (select 1 from quotes later where later.number = "quotes"."number" and later.revision > "quotes"."revision")`,
            ),
          ),
        tx.select({ productIds: widgetSettings.productIds }).from(widgetSettings),
      ]);
      return {
        products: ids.length,
        published: published.length,
        configurations: made[0]?.n ?? 0,
        quotes: quoted[0]?.n ?? 0,
        onWidget: (widget?.productIds ?? []).filter((p) => ids.includes(p)).length,
      };
    });
  },

  /**
   * Board D47: archives a configurator that has products. It leaves the lists, the product choice and the widget; its
   * configurations, quotes and published versions stay readable, so every quote stays reproducible. Restorable.
   */
  async archive(db: Db, ctx: ServiceContext, id: string) {
    assertCan(ctx, "model:edit");
    return tenant(db, ctx, async (tx) => {
      const c = await configuratorOf(tx, id);
      if (c.archivedAt) throw new ServiceError("conflict", "configurator already archived");
      await tx
        .update(configurators)
        .set({ archivedAt: new Date(), archivedBy: ctx.userId })
        .where(eq(configurators.id, id));
      await recordAudit(tx, ctx, {
        action: "configurator.archived",
        subject: { type: "configurator", id, label: c.name },
      });
    });
  },

  /** D43's «Archiviati»: an archived configurator back in use, with its products. */
  async restore(db: Db, ctx: ServiceContext, id: string) {
    assertCan(ctx, "model:edit");
    return tenant(db, ctx, async (tx) => {
      const c = await configuratorOf(tx, id);
      if (!c.archivedAt) throw new ServiceError("conflict", "configurator is not archived");
      await tx.update(configurators).set({ archivedAt: null, archivedBy: null }).where(eq(configurators.id, id));
      await recordAudit(tx, ctx, {
        action: "configurator.restored",
        subject: { type: "configurator", id, label: c.name },
      });
    });
  },

  /** Board D47 (E): deletes a configurator with no products, for good. One with products is archived instead. */
  async remove(db: Db, ctx: ServiceContext, id: string) {
    assertCan(ctx, "model:edit");
    return tenant(db, ctx, async (tx) => {
      const c = await configuratorOf(tx, id);
      const [held] = await tx.select({ n: count() }).from(products).where(eq(products.configuratorId, id));
      if ((held?.n ?? 0) > 0) throw new ServiceError("conflict", "configurator has products: archive it instead");
      await tx.delete(configurators).where(eq(configurators.id, id));
      await recordAudit(tx, ctx, {
        action: "configurator.deleted",
        subject: { type: "configurator", id, label: c.name },
      });
    });
  },
};

/** Who did something, as a line shows them: the name, else the email (an account with no name yet). */
export function who(u: { name: string | null; email: string } | undefined): string | null {
  return u ? u.name?.trim() || u.email : null;
}

/**
 * A product still in use: neither it nor its configurator archived (D47, D22). The catalogue, the product choice and the
 * widget offer only these; a quote or a configuration on an archived one still opens by its id.
 */
export const productInUse = and(
  isNull(products.archivedAt),
  sql`not exists (select 1 from "configurators" c where c.id = ${products.configuratorId} and c.archived_at is not null)`,
);

/** The configurator a product goes into, read inside the caller's transaction; not_found outside this tenant. */
export async function configuratorOf(tx: Tx, id: string) {
  const [c] = await tx.select().from(configurators).where(eq(configurators.id, id));
  if (!c) throw new ServiceError("not_found", "configurator not found");
  return c;
}

/** A configurator a new product can go into: not archived (D47). */
export async function openConfiguratorOf(tx: Tx, id: string) {
  const c = await configuratorOf(tx, id);
  if (c.archivedAt) throw new ServiceError("conflict", "configurator is archived");
  return c;
}
