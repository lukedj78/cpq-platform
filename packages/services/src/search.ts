/**
 * One search over what an organization works with (boards C23 and C24): its products, quotes, configurations, customers
 * and the rules of its models. Each kind is what its own page lists, so a role finds only what it may open.
 */
import { type Db, schema, withTenant } from "@cpq-platform/db";
import { DraftDocumentSchema } from "@cpq-platform/engine";
import { asc, desc } from "drizzle-orm";
import { configurationService } from "./configurations.ts";
import { can, type ServiceContext } from "./context.ts";
import { customerService } from "./customers.ts";
import { modelService } from "./models.ts";
import { quoteService } from "./quotes.ts";

const { configurators, modelDrafts, modelVersions } = schema;

export interface SearchProduct {
  id: string;
  key: string;
  name: string;
  configurator: string;
  /** The latest published version, null if never published. */
  published: number | null;
  draft: number | null;
}
export interface SearchRule {
  productId: string;
  productKey: string;
  kind: "rule" | "constraint";
  id: string;
  label: string | null;
  /** Found by its own words, not only by its product's: the palette leaves the others to the search page. */
  own: boolean;
}
export interface SearchResults {
  products: SearchProduct[];
  quotes: { id: string; code: string; title: string; gross: string; currency: string }[];
  configurations: { id: string; code: string; productKey: string; source: string; own: boolean }[];
  customers: { id: string; name: string; email: string | null }[];
  rules: SearchRule[];
}

/** Case, accents and the marks between a code's parts don't count: «pb 300», «PB-300» and «pb_300» are the same. */
const plain = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[-_]/g, " ");

/** Whether every word of the search is somewhere in one of the texts. */
export function matcher(text: string) {
  const words = plain(text).split(/\s+/).filter(Boolean);
  return (...texts: (string | null | undefined)[]) => {
    const all = plain(texts.filter(Boolean).join(" "));
    return words.every((w) => all.includes(w));
  };
}

const none: SearchResults = { products: [], quotes: [], configurations: [], customers: [], rules: [] };

export const searchService = {
  async search(db: Db, ctx: ServiceContext, text: string): Promise<SearchResults> {
    const query = text.trim().slice(0, 200);
    if (!plain(query).trim()) return none;
    const matches = matcher(query);
    const sells = can(ctx, "quote:read");
    const models = can(ctx, "model:read");
    const [products, documents, quotes, configurations, customers] = await Promise.all([
      models ? modelService.listProducts(db, ctx) : [],
      models
        ? withTenant(db, ctx, async (tx) => ({
            lines: await tx.select({ id: configurators.id, name: configurators.name }).from(configurators),
            drafts: await tx
              .select({ productId: modelDrafts.productId, number: modelDrafts.number, document: modelDrafts.document })
              .from(modelDrafts),
            versions: await tx
              .selectDistinctOn([modelVersions.productId], {
                productId: modelVersions.productId,
                number: modelVersions.number,
                document: modelVersions.document,
              })
              .from(modelVersions)
              .orderBy(asc(modelVersions.productId), desc(modelVersions.number)),
          }))
        : { lines: [], drafts: [], versions: [] },
      sells ? quoteService.list(db, ctx) : [],
      sells ? configurationService.list(db, ctx) : [],
      customerService.list(db, ctx),
    ]);
    return {
      products: products
        .filter((p) => matches(p.key, p.name))
        .map((p) => ({
          id: p.id,
          key: p.key,
          name: p.name,
          configurator: documents.lines.find((l) => l.id === p.configuratorId)?.name ?? "",
          published: documents.versions.find((v) => v.productId === p.id)?.number ?? null,
          draft: documents.drafts.find((d) => d.productId === p.id)?.number ?? null,
        }))
        // What can be sold first, then what is still being drawn.
        .sort((a, b) => Number(b.published !== null) - Number(a.published !== null)),
      quotes: quotes
        .filter((q) => matches(q.code, q.title, q.productKey, q.productName))
        .map(({ id, code, title, gross, currency }) => ({ id, code, title, gross, currency })),
      configurations: configurations
        .filter((c) => matches(c.code, c.name, c.productKey, c.productName))
        .map((c) => ({
          id: c.id,
          code: c.code,
          productKey: c.productKey,
          source: c.source,
          own: matches(c.code, c.name),
        })),
      customers: customers.filter((c) => matches(c.name, c.email)).map(({ id, name, email }) => ({ id, name, email })),
      // A model's rules as they stand in its draft, else in its last version; its product's code finds them too.
      rules: products.flatMap((p) => {
        const source =
          documents.drafts.find((d) => d.productId === p.id) ?? documents.versions.find((v) => v.productId === p.id);
        const document = DraftDocumentSchema.safeParse(source?.document);
        if (!document.success) return [];
        const { rules, constraints } = document.data.model;
        return [
          ...rules.map((r) => ({ kind: "rule" as const, id: r.id, label: r.label ?? null })),
          ...constraints.map((c) => ({ kind: "constraint" as const, id: c.id, label: c.label ?? null })),
        ]
          .filter((r) => matches(r.id, r.label, p.key, p.name))
          .map((r) => ({ ...r, own: matches(r.id, r.label), productId: p.id, productKey: p.key }));
      }),
    };
  },
};
