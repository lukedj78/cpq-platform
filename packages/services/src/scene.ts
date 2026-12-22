/**
 * The part library a product's 3D view draws with (ADR 0018). A tenant product is a copy of a pack's
 * model and price lists; the library stays in the pack, at the version the product came from
 * (products.source_pack). It is read from the database when that version was uploaded there, else
 * from the built-in packs. A product with no pack, or a pack with no library, has no 3D view: the
 * configurator shows the 2D drawing.
 */
import { type Db, schema, withTenant } from "@cpq-platform/db";
import { PACK_MANIFEST, PackManifestSchema, type PartLibrary, PartLibrarySchema } from "@cpq-platform/engine";
import { builtInPackAt, builtInPacks } from "@cpq-platform/engine/packs";
import { and, desc, eq, inArray } from "drizzle-orm";
import { assertCan, type ServiceContext } from "./context.ts";
import { parseSource } from "./pack-updates.ts";
import { templateOf } from "./templates.ts";

const { products, industryPackVersions, modelVersions, modelDrafts } = schema;

/** The library for product `key` (its template's) in a pack's files, or null when the pack has none. */
export function libraryInFiles(files: Record<string, string>, key: string): PartLibrary | null {
  try {
    const manifest = PackManifestSchema.parse(JSON.parse(files[PACK_MANIFEST] ?? "null"));
    const template = templateOf(
      key,
      manifest.products.map((p) => p.id),
    );
    const name = manifest.products.find((p) => p.id === template)?.parts;
    if (!name || files[name] === undefined) return null;
    const lib = PartLibrarySchema.safeParse(JSON.parse(files[name]));
    return lib.success && lib.data.product === template ? lib.data : null;
  } catch {
    return null;
  }
}

/** JSON with keys in order: the database stores documents as jsonb, which reorders them. */
const canon = (x: unknown): string =>
  JSON.stringify(x, (_, v) =>
    v && typeof v === "object" && !Array.isArray(v)
      ? Object.fromEntries(
          Object.keys(v)
            .sort()
            .map((k) => [k, (v as Record<string, unknown>)[k]]),
        )
      : v,
  );

/** Product `key`'s visual block in a pack's files, in key order, or null. */
function visualInFiles(files: Record<string, string>, key: string): string | null {
  try {
    const manifest = PackManifestSchema.parse(JSON.parse(files[PACK_MANIFEST] ?? "null"));
    const template = templateOf(
      key,
      manifest.products.map((p) => p.id),
    );
    const name = manifest.products.find((p) => p.id === template)?.model;
    const visual = name && files[name] !== undefined ? JSON.parse(files[name]).visual : undefined;
    return visual === undefined ? null : canon(visual);
  } catch {
    return null;
  }
}

export const sceneService = {
  /** With `versionId` (a saved configuration stays on the version it was made on), the library that draws that one. */
  async partLibrary(db: Db, ctx: ServiceContext, productId: string, versionId?: string): Promise<PartLibrary | null> {
    assertCan(ctx, "model:read");
    const product = await withTenant(db, { organizationId: ctx.organizationId, readOnly: true }, async (tx) => {
      const [p] = await tx
        .select({ key: products.key, sourcePack: products.sourcePack })
        .from(products)
        .where(eq(products.id, productId));
      if (!p) return undefined;
      // What the product draws now: its latest published version, else its draft.
      const [v] = await tx
        .select({ id: modelVersions.id, document: modelVersions.document })
        .from(modelVersions)
        .where(eq(modelVersions.productId, productId))
        .orderBy(desc(modelVersions.number))
        .limit(1);
      const [older] =
        versionId === undefined || v?.id === versionId
          ? []
          : await tx
              .select({ document: modelVersions.document })
              .from(modelVersions)
              .where(and(eq(modelVersions.productId, productId), eq(modelVersions.id, versionId)));
      const [d] = v
        ? []
        : await tx
            .select({ document: modelDrafts.document })
            .from(modelDrafts)
            .where(eq(modelDrafts.productId, productId));
      const visual = ((older ?? v ?? d)?.document as { model?: { visual?: unknown } } | undefined)?.model?.visual;
      return { ...p, visual: visual === undefined ? null : canon(visual), older: older !== undefined };
    });
    if (!product) return null;
    const source = parseSource(product.sourcePack ?? null);
    if (source) {
      const [row] = await db
        .select({ files: industryPackVersions.files })
        .from(industryPackVersions)
        .where(
          and(
            eq(industryPackVersions.packId, source.packId),
            eq(industryPackVersions.version, source.version),
            inArray(industryPackVersions.status, ["published", "withdrawn"]),
          ),
        );
      const files = row?.files ?? builtInPackAt(source.packId, source.version)?.files;
      const own = files ? libraryInFiles(files, product.key) : null;
      // An older version may describe its picture another way than the pack the product is at now.
      if (own && files && (!product.older || visualInFiles(files, product.key) === product.visual)) return own;
      for (let n = source.version - 1; product.older && product.visual !== null && n > 0; n--) {
        const past = builtInPackAt(source.packId, n)?.files;
        const lib =
          past && visualInFiles(past, product.key) === product.visual ? libraryInFiles(past, product.key) : null;
        if (lib) return lib;
      }
    }
    // A pack may add the drawing after the product was made from it (Serramenti v3), or the product may predate
    // keeping its source: a library draws it when its pack describes this product's picture exactly as the product
    // does, the same visual block. The newest such version of the product's own pack first, then any other.
    if (product.visual === null) return null;
    const published = await db
      .select({
        packId: industryPackVersions.packId,
        version: industryPackVersions.version,
        files: industryPackVersions.files,
      })
      .from(industryPackVersions)
      .where(eq(industryPackVersions.status, "published"));
    const candidates = [
      ...published.map((v) => ({ ...v, files: v.files as Record<string, string> })),
      ...builtInPacks
        .filter((b) => !published.some((v) => v.packId === b.id && v.version === b.version))
        .map((b) => ({ packId: b.id, version: b.version, files: b.files })),
    ].sort(
      (a, b) =>
        Number(b.packId === source?.packId) - Number(a.packId === source?.packId) ||
        b.version - a.version ||
        (a.packId < b.packId ? -1 : a.packId > b.packId ? 1 : 0),
    );
    for (const c of candidates)
      if (visualInFiles(c.files, product.key) === product.visual) {
        const lib = libraryInFiles(c.files, product.key);
        if (lib) return lib;
      }
    return null;
  },
};
