/**
 * Saved configurations (Fetta A step 6, wireframe G1). The browser runs the engine for feedback
 * while the commerciale chooses; on save the server runs it again on the stored version and keeps
 * that result (ADR 0012: the engine decides, never the client).
 */
import { type Db, schema, type Tx, withTenant } from "@cpq-platform/db";
import {
  compile,
  type DraftDocument,
  DraftDocumentSchema,
  type Evaluation,
  evaluate,
  type PriceResult,
  price,
  type Selections,
  SelectionsSchema,
} from "@cpq-platform/engine";
import { desc, eq, max, sql } from "drizzle-orm";
import { assertCan, type ServiceContext, ServiceError } from "./context.ts";

const { configurations, modelVersions, products } = schema;

/** Name and selections as the browser sends them. */
function parseInput(input: unknown): { name: string; selections: Selections } {
  const i = (input ?? {}) as { name?: unknown; selections?: unknown };
  const name = typeof i.name === "string" ? i.name.trim() : "";
  if (!name || name.length > 200) throw new ServiceError("invalid", "name is required (at most 200 characters)");
  const selections = SelectionsSchema.safeParse(i.selections);
  if (!selections.success) throw new ServiceError("invalid", selections.error.message);
  return { name, selections: selections.data };
}

const tenant = <T>(db: Db, ctx: ServiceContext, fn: (tx: Tx) => Promise<T>) =>
  withTenant(db, { organizationId: ctx.organizationId }, fn);

/** The code people read and type (G14): CFG-0042. */
export const configurationCode = (n: number) => `CFG-${String(n).padStart(4, "0")}`;

/** Runs the engine on a published document, as both save and open do. */
export function runEngine(document: DraftDocument, selections: Selections, date: string) {
  const cm = compile(document.model);
  const evaluation: Evaluation = evaluate(cm, selections);
  const priced: PriceResult = price(cm, document.priceLists, selections, { date });
  return { evaluation, price: priced };
}

async function versionDocument(tx: Tx, versionId: string) {
  const [v] = await tx.select().from(modelVersions).where(eq(modelVersions.id, versionId));
  if (!v) throw new ServiceError("not_found", "version not found");
  return { version: v, document: DraftDocumentSchema.parse(v.document) };
}

export interface ConfigurationView {
  id: string;
  code: string;
  name: string;
  productId: string;
  productName: string;
  versionId: string;
  versionNumber: number;
  /** True when a newer version of the product has been published since. */
  outdated: boolean;
  selections: Selections;
  document: DraftDocument;
}

export const configurationService = {
  /**
   * Saves a new configuration on a published version, or updates one (same version: a saved
   * configuration never moves to another version by itself). `date` is the price date.
   */
  async save(
    db: Db,
    ctx: ServiceContext,
    p: { versionId: string; input: unknown; date: string; configurationId?: string },
  ) {
    assertCan(ctx, "quote:create");
    const { name, selections } = parseInput(p.input);
    return tenant(db, ctx, async (tx) => {
      const { version, document } = await versionDocument(tx, p.versionId);
      const result = runEngine(document, selections, p.date);
      const values = {
        name,
        selections,
        status: result.evaluation.status,
        gross: result.price.ok ? result.price.gross : null,
        currency: result.price.ok ? result.price.currency : null,
        updatedBy: ctx.userId,
        updatedAt: new Date(),
      };
      if (p.configurationId) {
        const [current] = await tx
          .select({ versionId: configurations.modelVersionId })
          .from(configurations)
          .where(eq(configurations.id, p.configurationId))
          .for("update");
        if (!current) throw new ServiceError("not_found", "configuration not found");
        if (current.versionId !== version.id) throw new ServiceError("conflict", "configuration is on another version");
        const [row] = await tx
          .update(configurations)
          .set(values)
          .where(eq(configurations.id, p.configurationId))
          .returning();
        if (!row) throw new ServiceError("not_found", "configuration not found");
        return { ...row, code: configurationCode(row.number) };
      }
      // Serialize numbering per tenant: two saves at once must not take the same number.
      await tx.execute(
        sql`select pg_advisory_xact_lock(hashtext('configurations:' || current_setting('app.organization', true)))`,
      );
      const [{ last } = { last: 0 }] = await tx.select({ last: max(configurations.number) }).from(configurations);
      const [row] = await tx
        .insert(configurations)
        .values({
          ...values,
          organizationId: ctx.organizationId,
          number: (last ?? 0) + 1,
          productId: version.productId,
          modelVersionId: version.id,
          createdBy: ctx.userId,
        })
        .returning();
      if (!row) throw new ServiceError("conflict", "configuration not saved");
      return { ...row, code: configurationCode(row.number) };
    });
  },

  /** Wireframe G1: newest first. */
  async list(db: Db, ctx: ServiceContext) {
    assertCan(ctx, "quote:create");
    return tenant(db, ctx, async (tx) => {
      const rows = await tx
        .select({
          id: configurations.id,
          number: configurations.number,
          name: configurations.name,
          status: configurations.status,
          gross: configurations.gross,
          currency: configurations.currency,
          updatedAt: configurations.updatedAt,
          productName: products.name,
          versionNumber: modelVersions.number,
        })
        .from(configurations)
        .innerJoin(products, eq(products.id, configurations.productId))
        .innerJoin(modelVersions, eq(modelVersions.id, configurations.modelVersionId))
        .orderBy(desc(configurations.updatedAt));
      return rows.map((r) => ({ ...r, code: configurationCode(r.number) }));
    });
  },

  async get(db: Db, ctx: ServiceContext, id: string): Promise<ConfigurationView> {
    assertCan(ctx, "quote:create");
    return tenant(db, ctx, async (tx) => {
      const [c] = await tx.select().from(configurations).where(eq(configurations.id, id));
      if (!c) throw new ServiceError("not_found", "configuration not found");
      const { version, document } = await versionDocument(tx, c.modelVersionId);
      const [p] = await tx.select({ name: products.name }).from(products).where(eq(products.id, c.productId));
      const [latest] = await tx
        .select({ n: max(modelVersions.number) })
        .from(modelVersions)
        .where(eq(modelVersions.productId, c.productId));
      return {
        id: c.id,
        code: configurationCode(c.number),
        name: c.name,
        productId: c.productId,
        productName: p?.name ?? "",
        versionId: version.id,
        versionNumber: version.number,
        outdated: (latest?.n ?? version.number) > version.number,
        selections: c.selections as Selections,
        document,
      };
    });
  },

  async remove(db: Db, ctx: ServiceContext, id: string) {
    assertCan(ctx, "quote:create");
    return tenant(db, ctx, async (tx) => {
      const [row] = await tx
        .delete(configurations)
        .where(eq(configurations.id, id))
        .returning({ id: configurations.id });
      if (!row) throw new ServiceError("not_found", "configuration not found");
    });
  },
};
