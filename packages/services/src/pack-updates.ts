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
  type PackUpdateChoices,
  packUpdateCommands,
  replay,
  type ValidatedProduct,
} from "@cpq-platform/engine";
import { builtInPackAt, builtInPacks } from "@cpq-platform/engine/packs";
import { and, count, desc, eq, inArray, max } from "drizzle-orm";
import { assertCan, type ServiceContext, ServiceError } from "./context.ts";
import { packAllowed } from "./packs.ts";
import { asProduct, templateOf } from "./templates.ts";

const { products, modelDrafts, modelDraftCommands, modelVersions, industryPacks, industryPackVersions } = schema;

/** Why a product cannot be updated now, when an update exists; `update_draft`: its open draft is this very update. */
export type PackUpdateBlock = "open_draft" | "update_draft" | "unpublished";

export interface PackUpdateSummary {
  productId: string;
  packId: string;
  packName: string;
  /** The pack version the product started from (or was last updated to). */
  from: number;
  /** The newest published version of the pack. */
  to: number;
  /** When that version came out (null for a built-in pack). */
  publishedAt: Date | null;
  changes: number;
  conflicts: number;
  /** Elements only the tenant changed: they stay. */
  keptMine: number;
  blocked: PackUpdateBlock | null;
  /** The draft that blocks it, when there is one. */
  openDraft: number | null;
  /** The draft the update becomes (D46 "Diventa la Bozza #N"). */
  draftNumber: number | null;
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

/** The product `key` as pack `packId` version `version` has it (its template): from the database, else the built-in pack. */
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
  // A product's code is its template's, or carries it before a "_" (finestra_2): the template, renamed to the product.
  const pick = (list: { document: unknown }[]) => {
    const docs = list.map((x) => doc(x.document));
    const template = templateOf(
      key,
      docs.map((d) => d.model.id),
    );
    const d = docs.find((x) => x.model.id === template);
    return d ? asProduct(d, key) : null;
  };
  if (row) return pick(row.products as ValidatedProduct[]);
  return pick(builtInPackAt(packId, version)?.products ?? []);
}

/** The newest published version of a pack, with its name; a built-in pack nobody uploaded is its own v1. */
async function newestPublished(
  db: Db,
  packId: string,
): Promise<{ version: number; name: string; publishedAt: Date | null } | null> {
  const [row] = await db
    .select({
      version: industryPackVersions.version,
      name: industryPacks.name,
      publishedAt: industryPackVersions.publishedAt,
    })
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
  return b && !any ? { version: b.version, name: b.name, publishedAt: null } : null;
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
      .select({
        id: modelDrafts.id,
        number: modelDrafts.number,
        status: modelDrafts.status,
        packUpdate: modelDrafts.packUpdate,
      })
      .from(modelDrafts)
      .where(eq(modelDrafts.productId, productId));
    const [{ n } = { n: 0 }] = draft
      ? await tx.select({ n: count() }).from(modelDraftCommands).where(eq(modelDraftCommands.draftId, draft.id))
      : [];
    const open = draft && (n > 0 || draft.status !== "editing" || draft.packUpdate !== null) ? draft.number : null;
    return {
      product,
      published: version ? doc(version.document) : null,
      open,
      draft: draft?.number ?? null,
      taken: draft?.packUpdate,
    };
  });
  const source = parseSource(mine.product.sourcePack);
  if (!source) return null;
  // A pack limited to other tenants sends this one no new versions (board P31).
  if (!(await packAllowed(db, ctx.organizationId))(source.packId)) return null;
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
    mine.published === null
      ? "unpublished"
      : mine.open === null
        ? null
        : mine.taken === `${source.packId}@${newest.version}`
          ? "update_draft"
          : "open_draft";
  return {
    productId,
    packId: source.packId,
    packName: newest.name,
    from: source.version,
    to: newest.version,
    publishedAt: newest.publishedAt,
    changes: update.changes.length,
    conflicts: update.changes.filter((c) => c.conflict).length,
    keptMine: update.keptMine,
    blocked,
    openDraft: mine.open,
    draftNumber: mine.draft,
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

  /**
   * Board D46 "Crea la bozza aggiornata": the chosen sides become commands in the product's draft,
   * from the pack's channel, on top of the latest published version. The draft then goes through
   * review and publication as usual; publishing makes the new pack version the product's source.
   */
  async createDraft(
    db: Db,
    ctx: ServiceContext,
    productId: string,
    choices: PackUpdateChoices = {},
  ): Promise<{ draftNumber: number; commands: number; packUpdate: string }> {
    assertCan(ctx, "model:edit");
    const p = await compute(db, ctx, productId);
    if (!p) throw new ServiceError("conflict", "no pack update for this product");
    if (p.blocked)
      throw new ServiceError("conflict", `the update is blocked: ${p.blocked}`, {
        blocked: p.blocked,
        openDraft: p.openDraft,
      });
    const keys = new Set(p.update.changes.map((c) => c.key));
    for (const [k, v] of Object.entries(choices))
      if (!keys.has(k) || (v !== "pack" && v !== "mine")) throw new ServiceError("invalid", `unknown choice "${k}"`);
    const packUpdate = `${p.packId}@${p.to}`;
    return withTenant(db, { organizationId: ctx.organizationId, readOnly: false }, async (tx) => {
      const [draft] = await tx.select().from(modelDrafts).where(eq(modelDrafts.productId, productId)).for("update");
      if (!draft) throw new ServiceError("not_found", "draft not found");
      // Checked again under the lock: someone may have started editing meanwhile.
      const [{ n } = { n: 0 }] = await tx
        .select({ n: count() })
        .from(modelDraftCommands)
        .where(eq(modelDraftCommands.draftId, draft.id));
      if (n > 0 || draft.status !== "editing" || draft.packUpdate !== null)
        throw new ServiceError("conflict", "the update is blocked: open_draft", {
          blocked: "open_draft",
          openDraft: draft.number,
        });
      const mine = doc(draft.document);
      const commands = packUpdateCommands(mine, p.update, choices);
      if (commands.length === 0) throw new ServiceError("invalid", "nothing to take from the pack with these choices");
      const built = replay(mine, commands);
      if (!built.ok) throw new ServiceError("invalid", built.message, { index: built.index });
      const [{ last } = { last: null }] = await tx
        .select({ last: max(modelDraftCommands.seq) })
        .from(modelDraftCommands)
        .where(eq(modelDraftCommands.draftId, draft.id));
      await tx.insert(modelDraftCommands).values(
        commands.map((command, i) => ({
          organizationId: ctx.organizationId,
          draftId: draft.id,
          seq: (last ?? 0) + i + 1,
          command: command as object,
          authorId: ctx.userId,
          channel: "pack" as const,
        })),
      );
      await tx
        .update(modelDrafts)
        .set({ document: built.document, packUpdate, updatedBy: ctx.userId, updatedAt: new Date() })
        .where(eq(modelDrafts.id, draft.id));
      return { draftNumber: draft.number, commands: commands.length, packUpdate };
    });
  },
};
