/**
 * Updating a product to a newer version of the industry pack it started from (boards D45, D46).
 * The product is the tenant's copy: this reads, compares and proposes; nothing changes by itself.
 * The comparison is the engine's (diffPackUpdate): the base is the product in the pack version it
 * started from, the other sides the newest published pack version and the product's latest
 * published version.
 */
import { type Db, schema, withTenant } from "@cpq-platform/db";
import {
  type DraftDocument,
  DraftDocumentSchema,
  diffPackUpdate,
  type PackUpdate,
  type ValidatedProduct,
} from "@cpq-platform/engine";
import { builtInPacks } from "@cpq-platform/engine/packs";
import { and, count, desc, eq, inArray } from "drizzle-orm";
import { assertCan, type ServiceContext, ServiceError } from "./context.ts";

const { products, modelDrafts, modelDraftCommands, modelVersions, industryPacks, industryPackVersions } = schema;

/** Why a product cannot be updated now, when an update exists. */
export type PackUpdateBlock = "open_draft" | "unpublished";

export interface PackUpdateSummary {
  productId: string;
  packId: string;
  packName: string;
  /** The pack version the product started from (or was last updated to). */
  from: number;
  /** The newest published version of the pack. */
  to: number;
  changes: number;
  conflicts: number;
  /** Elements only the tenant changed: they stay. */
  keptMine: number;
  blocked: PackUpdateBlock | null;
  /** The draft that blocks it, when there is one. */
  openDraft: number | null;
}

export interface PackUpdatePreview extends PackUpdateSummary {
  update: PackUpdate;
}

/** "<pack>@<version>" as products.source_pack holds it. */
export function parseSource(source: string | null): { packId: string; version: number } | null {
  const m = source?.match(/^([a-z0-9][a-z0-9-]*)@(\d+)$/);
  return m ? { packId: m[1]!, version: Number(m[2]) } : null;
}

const doc = (x: unknown): DraftDocument => DraftDocumentSchema.parse(x);

/** The product `key` as pack `packId` version `version` has it: from the database, else the built-in pack. */
async function packProductAt(db: Db, packId: string, version: number, key: string): Promise<DraftDocument | null> {
  const [row] = await db
    .select({ products: industryPackVersions.products })
    .from(industryPackVersions)
    .where(
      and(
        eq(industryPackVersions.packId, packId),
        eq(industryPackVersions.version, version),
        inArray(industryPackVersions.status, ["published", "withdrawn"]),
      ),
    );
  if (row) {
    const p = (row.products as ValidatedProduct[]).find((x) => x.document.model.id === key);
    return p ? doc(p.document) : null;
  }
  const b = builtInPacks.find((x) => x.id === packId && x.version === version);
  const p = b?.products.find((x) => x.document.model.id === key);
  return p ? doc(p.document) : null;
}

/** The newest published version of a pack, with its name; a built-in pack nobody uploaded is its own v1. */
async function newestPublished(db: Db, packId: string): Promise<{ version: number; name: string } | null> {
  const [row] = await db
    .select({ version: industryPackVersions.version, name: industryPacks.name })
    .from(industryPackVersions)
    .innerJoin(industryPacks, eq(industryPacks.id, industryPackVersions.packId))
    .where(and(eq(industryPackVersions.packId, packId), eq(industryPackVersions.status, "published")))
    .orderBy(desc(industryPackVersions.version))
    .limit(1);
  if (row) return row;
  const [any] = await db
    .select({ id: industryPackVersions.id })
    .from(industryPackVersions)
    .where(eq(industryPackVersions.packId, packId))
    .limit(1);
  const b = builtInPacks.find((x) => x.id === packId);
  // Once a pack has versions in the database, those decide: a withdrawn-only pack offers nothing.
  return b && !any ? { version: b.version, name: b.name } : null;
}

async function compute(db: Db, ctx: ServiceContext, productId: string): Promise<PackUpdatePreview | null> {
  const mine = await withTenant(db, { organizationId: ctx.organizationId, readOnly: true }, async (tx) => {
    const [product] = await tx.select().from(products).where(eq(products.id, productId));
    if (!product) throw new ServiceError("not_found", "product not found");
    const [version] = await tx
      .select({ document: modelVersions.document })
      .from(modelVersions)
      .where(eq(modelVersions.productId, productId))
      .orderBy(desc(modelVersions.number))
      .limit(1);
    const [draft] = await tx
      .select({ id: modelDrafts.id, number: modelDrafts.number, status: modelDrafts.status })
      .from(modelDrafts)
      .where(eq(modelDrafts.productId, productId));
    const [{ n } = { n: 0 }] = draft
      ? await tx.select({ n: count() }).from(modelDraftCommands).where(eq(modelDraftCommands.draftId, draft.id))
      : [];
    const open = draft && (n > 0 || draft.status !== "editing") ? draft.number : null;
    return { product, published: version ? doc(version.document) : null, open };
  });
  const source = parseSource(mine.product.sourcePack);
  if (!source) return null;
  const newest = await newestPublished(db, source.packId);
  if (!newest || newest.version <= source.version) return null;
  const key = mine.product.key;
  const [base, pack] = await Promise.all([
    packProductAt(db, source.packId, source.version, key),
    packProductAt(db, source.packId, newest.version, key),
  ]);
  // The newer version no longer has this product, or the old one cannot be read: nothing to offer.
  if (!base || !pack) return null;
  const update = mine.published ? diffPackUpdate(base, pack, mine.published) : diffPackUpdate(base, pack, base);
  if (update.changes.length === 0) return null;
  const blocked: PackUpdateBlock | null =
    mine.published === null ? "unpublished" : mine.open !== null ? "open_draft" : null;
  return {
    productId,
    packId: source.packId,
    packName: newest.name,
    from: source.version,
    to: newest.version,
    changes: update.changes.length,
    conflicts: update.changes.filter((c) => c.conflict).length,
    keptMine: update.keptMine,
    blocked,
    openDraft: mine.open,
    update,
  };
}

export const packUpdateService = {
  /** Board D45: whether a newer pack version has something for this product, in short. */
  async available(db: Db, ctx: ServiceContext, productId: string): Promise<PackUpdateSummary | null> {
    assertCan(ctx, "model:read");
    const p = await compute(db, ctx, productId);
    if (!p) return null;
    const { update: _, ...summary } = p;
    return summary;
  },

  /** Board D46: every change of the pack, set against the tenant's own. */
  async preview(db: Db, ctx: ServiceContext, productId: string): Promise<PackUpdatePreview | null> {
    assertCan(ctx, "model:read");
    return compute(db, ctx, productId);
  },
};
