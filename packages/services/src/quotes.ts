/**
 * Quotes (Fetta A step 8, wireframes G4 and G5). A quote freezes a saved configuration: the
 * server runs the engine on the configuration's version at the price date and stores selections,
 * evaluation and breakdown. The PDF is rendered from that snapshot only, and `get` recomputes it
 * from the version to show that the quote is reproducible.
 */
import { type Db, schema, type Tx, withTenant } from "@cpq-platform/db";
import {
  type DraftDocument,
  DraftDocumentSchema,
  type Evaluation,
  type PriceBreakdown,
  type Selections,
} from "@cpq-platform/engine";
import { desc, eq, max, sql } from "drizzle-orm";
import { configurationCode, runEngine } from "./configurations.ts";
import { assertCan, type ServiceContext, ServiceError } from "./context.ts";
import { sha256 } from "./models.ts";

const { configurations, modelVersions, products, quotes } = schema;

const tenant = <T>(db: Db, ctx: ServiceContext, fn: (tx: Tx) => Promise<T>) =>
  withTenant(db, { organizationId: ctx.organizationId }, fn);

/** The code people read: PRV-0007. */
export const quoteCode = (n: number) => `PRV-${String(n).padStart(4, "0")}`;

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export interface QuoteView {
  id: string;
  code: string;
  configurationId: string;
  configurationCode: string;
  title: string;
  issuer: { name: string };
  productName: string;
  versionNumber: number;
  documentSha256: string;
  priceDate: string;
  createdAt: Date;
  selections: Selections;
  evaluation: Evaluation;
  breakdown: PriceBreakdown;
  /** The model of the version, for labels (attribute and option names). */
  document: DraftDocument;
  /** The engine, run again on the version at the price date, gives the same evaluation and breakdown. */
  reproducible: boolean;
}

export const quoteService = {
  /** Issues a quote from a saved configuration. Only a complete, valid configuration with a price. */
  async create(db: Db, ctx: ServiceContext, p: { configurationId: string; date: string; issuer: { name: string } }) {
    assertCan(ctx, "quote:create");
    if (!ISO_DATE.test(p.date)) throw new ServiceError("invalid", "date must be YYYY-MM-DD");
    return tenant(db, ctx, async (tx) => {
      const [c] = await tx.select().from(configurations).where(eq(configurations.id, p.configurationId));
      if (!c) throw new ServiceError("not_found", "configuration not found");
      const [v] = await tx.select().from(modelVersions).where(eq(modelVersions.id, c.modelVersionId));
      if (!v) throw new ServiceError("not_found", "version not found");
      const selections = c.selections as Selections;
      const result = runEngine(DraftDocumentSchema.parse(v.document), selections, p.date);
      if (result.evaluation.status !== "valid" && result.evaluation.status !== "validWithWarnings")
        throw new ServiceError("invalid", `configuration is ${result.evaluation.status}`, {
          status: result.evaluation.status,
        });
      if (!result.price.ok) throw new ServiceError("invalid", result.price.reason, { status: "unpriced" });

      await tx.execute(
        sql`select pg_advisory_xact_lock(hashtext('quotes:' || current_setting('app.organization', true)))`,
      );
      const [{ last } = { last: 0 }] = await tx.select({ last: max(quotes.number) }).from(quotes);
      const [row] = await tx
        .insert(quotes)
        .values({
          organizationId: ctx.organizationId,
          number: (last ?? 0) + 1,
          configurationId: c.id,
          productId: c.productId,
          modelVersionId: v.id,
          documentSha256: v.documentSha256,
          issuer: { name: p.issuer.name },
          title: c.name,
          selections,
          evaluation: result.evaluation,
          breakdown: result.price,
          priceDate: p.date,
          gross: result.price.gross,
          currency: result.price.currency,
          createdBy: ctx.userId,
        })
        .returning();
      if (!row) throw new ServiceError("conflict", "quote not saved");
      return { id: row.id, code: quoteCode(row.number) };
    });
  },

  /** Wireframe G5: newest first. */
  async list(db: Db, ctx: ServiceContext) {
    assertCan(ctx, "quote:create");
    return tenant(db, ctx, async (tx) => {
      const rows = await tx
        .select({
          id: quotes.id,
          number: quotes.number,
          title: quotes.title,
          gross: quotes.gross,
          currency: quotes.currency,
          priceDate: quotes.priceDate,
          createdAt: quotes.createdAt,
          productName: products.name,
          configurationNumber: configurations.number,
          configurationCreatedAt: configurations.createdAt,
        })
        .from(quotes)
        .innerJoin(products, eq(products.id, quotes.productId))
        .innerJoin(configurations, eq(configurations.id, quotes.configurationId))
        .orderBy(desc(quotes.number));
      return rows.map((r) => ({
        ...r,
        code: quoteCode(r.number),
        configurationCode: configurationCode(r.configurationNumber, r.configurationCreatedAt),
      }));
    });
  },

  async get(db: Db, ctx: ServiceContext, id: string): Promise<QuoteView> {
    assertCan(ctx, "quote:create");
    return tenant(db, ctx, async (tx) => {
      const [q] = await tx.select().from(quotes).where(eq(quotes.id, id));
      if (!q) throw new ServiceError("not_found", "quote not found");
      const [v] = await tx.select().from(modelVersions).where(eq(modelVersions.id, q.modelVersionId));
      const [p] = await tx.select({ name: products.name }).from(products).where(eq(products.id, q.productId));
      const [c] = await tx
        .select({ number: configurations.number, createdAt: configurations.createdAt })
        .from(configurations)
        .where(eq(configurations.id, q.configurationId));
      if (!v || !c) throw new ServiceError("not_found", "quote source not found");
      const document = DraftDocumentSchema.parse(v.document);
      const selections = q.selections as Selections;
      const again = runEngine(document, selections, q.priceDate);
      // The stored version still hashes to what the quote recorded, and the engine agrees with the snapshot.
      const reproducible =
        sha256(v.document) === q.documentSha256 &&
        sha256(again.evaluation) === sha256(q.evaluation) &&
        sha256(again.price) === sha256(q.breakdown);
      return {
        id: q.id,
        code: quoteCode(q.number),
        configurationId: q.configurationId,
        configurationCode: configurationCode(c.number, c.createdAt),
        title: q.title,
        issuer: q.issuer as { name: string },
        productName: p?.name ?? "",
        versionNumber: v.number,
        documentSha256: q.documentSha256,
        priceDate: q.priceDate,
        createdAt: q.createdAt,
        selections,
        evaluation: q.evaluation as Evaluation,
        breakdown: q.breakdown as PriceBreakdown,
        document,
        reproducible,
      };
    });
  },
};
