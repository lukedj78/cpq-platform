/**
 * The part library a product's 3D view draws with (ADR 0018). A tenant product is a copy of a pack's
 * model and price lists; the library stays in the pack, at the version the product came from
 * (products.source_pack). It is read from the database when that version was uploaded there, else
 * from the built-in packs. A product with no pack, or a pack with no library, has no 3D view: the
 * configurator shows the 2D drawing.
 */
import { type Db, schema, withTenant } from "@cpq-platform/db";
import { PACK_MANIFEST, PackManifestSchema, type PartLibrary, PartLibrarySchema } from "@cpq-platform/engine";
import { archivedPacks, builtInPackAt, builtInPacks } from "@cpq-platform/engine/packs";
import { and, eq, inArray } from "drizzle-orm";
import { assertCan, type ServiceContext } from "./context.ts";
import { parseSource } from "./pack-updates.ts";

const { products, industryPackVersions } = schema;

/** The library for product `key` in a pack's files, or null when the pack has none. */
export function libraryInFiles(files: Record<string, string>, key: string): PartLibrary | null {
  try {
    const manifest = PackManifestSchema.parse(JSON.parse(files[PACK_MANIFEST] ?? "null"));
    const name = manifest.products.find((p) => p.id === key)?.parts;
    if (!name || files[name] === undefined) return null;
    const lib = PartLibrarySchema.safeParse(JSON.parse(files[name]));
    return lib.success && lib.data.product === key ? lib.data : null;
  } catch {
    return null;
  }
}

/** Product `key`'s model in a pack's files, as compact JSON, or null. */
function modelInFiles(files: Record<string, string>, key: string): string | null {
  try {
    const manifest = PackManifestSchema.parse(JSON.parse(files[PACK_MANIFEST] ?? "null"));
    const name = manifest.products.find((p) => p.id === key)?.model;
    // Compared as data: the same model written with other spacing is the same model.
    return name && files[name] !== undefined ? JSON.stringify(JSON.parse(files[name])) : null;
  } catch {
    return null;
  }
}

export const sceneService = {
  async partLibrary(db: Db, ctx: ServiceContext, productId: string): Promise<PartLibrary | null> {
    assertCan(ctx, "model:read");
    const product = await withTenant(db, { organizationId: ctx.organizationId, readOnly: true }, async (tx) => {
      const [p] = await tx
        .select({ key: products.key, sourcePack: products.sourcePack })
        .from(products)
        .where(eq(products.id, productId));
      return p;
    });
    const source = parseSource(product?.sourcePack ?? null);
    if (!product || !source) return null;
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
    if (!files) return null;
    const own = libraryInFiles(files, product.key);
    if (own) return own;
    // A later version of the pack may add the drawing alone (Serramenti v3): it draws this product too while
    // the product's model is that version's, the same data. Nothing to update, so nothing an update could carry.
    const model = modelInFiles(files, product.key);
    if (model === null) return null;
    const later = await db
      .select({ version: industryPackVersions.version, files: industryPackVersions.files })
      .from(industryPackVersions)
      .where(and(eq(industryPackVersions.packId, source.packId), eq(industryPackVersions.status, "published")));
    // Built-in versions count too, the replaced ones included: v3's drawing is still the one for a v2 model.
    const builtIn = [...builtInPacks, ...archivedPacks].filter(
      (p) => p.id === source.packId && !later.some((v) => v.version === p.version),
    );
    const candidates = [
      ...later.map((v) => ({ version: v.version, files: v.files as Record<string, string> })),
      ...builtIn.map((p) => ({ version: p.version, files: p.files })),
    ]
      .filter((v) => v.version > source.version)
      .sort((a, b) => b.version - a.version);
    for (const c of candidates)
      if (modelInFiles(c.files, product.key) === model) {
        const lib = libraryInFiles(c.files, product.key);
        if (lib) return lib;
      }
    return null;
  },
};
