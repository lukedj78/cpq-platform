/**
 * Saved configurations (Fetta A step 6, wireframe G1). The browser runs the engine for feedback
 * while the commerciale chooses; on save the server runs it again on the stored version and keeps
 * that result (ADR 0012: the engine decides, never the client).
 */
import { type Db, schema, type Tx, withTenant } from "@cpq-platform/db";
import {
  applyOrgPriceList,
  compile,
  type DraftDocument,
  DraftDocumentSchema,
  type Evaluation,
  evaluate,
  type OrgPriceList,
  type PriceResult,
  price,
  type Selections,
  SelectionsSchema,
  selectOrgPriceList,
} from "@cpq-platform/engine";
import { desc, eq, max, sql } from "drizzle-orm";
import { recordAudit } from "./audit.ts";
import { assertCan, type ServiceContext, ServiceError } from "./context.ts";
import { personLabel } from "./people.ts";
import { orgPricing } from "./price-lists.ts";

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
  withTenant(db, { organizationId: ctx.organizationId, readOnly: ctx.readOnly === true }, fn);

/** Crockford's base 32: no I, L, O or U, so a code read aloud or typed from paper has no look-alikes. */
const CODE_ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";

/**
 * The code people read and type (G1, G14): CFG-2412-7KQ, the year and month it was made, then the organization's
 * number scrambled into three characters (four past 32,768). Scrambling is a bijection (an odd multiplier modulo a
 * power of two), so codes stay unique per organization without looking like a counter a customer could walk.
 */
export function configurationCode(n: number, createdAt: Date): string {
  let width = 3;
  while (n >= 32 ** width) width++;
  const space = 32n ** BigInt(width);
  let x = (BigInt(n) * 0x2f5bn) % space;
  let tail = "";
  for (let i = 0; i < width; i++) {
    tail = CODE_ALPHABET[Number(x % 32n)] + tail;
    x /= 32n;
  }
  const yymm = createdAt.toISOString().slice(2, 7).replace("-", "");
  return `CFG-${yymm}-${tail}`;
}

/** Runs the engine on a published document, as both save and open do. */
/**
 * The engine on a version: evaluation and price at `date`, for `customerId`. With the organization's price lists
 * (ADR 0020) the one for that date and customer applies on top of the product's price; `orgList` names it.
 */
export function runEngine(
  document: DraftDocument,
  selections: Selections,
  date: string,
  customerId?: string | null,
  pricing?: { lists: OrgPriceList[]; assigned: string | null },
) {
  const cm = compile(document.model);
  const evaluation: Evaluation = evaluate(cm, selections);
  const own: PriceResult = price(cm, document.priceLists, selections, {
    date,
    ...(customerId ? { customerId } : {}),
  });
  const orgList =
    own.ok && pricing ? selectOrgPriceList(pricing.lists, { date, assigned: pricing.assigned }) : undefined;
  const priced = orgList ? applyOrgPriceList(own, orgList) : own;
  return { evaluation, price: priced, orgList: priced.ok ? (orgList ?? null) : null };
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
  productKey: string;
  versionId: string;
  versionNumber: number;
  /** The published document's hash. */
  versionSha: string;
  /** True when a newer version of the product has been published since. */
  outdated: boolean;
  selections: Selections;
  document: DraftDocument;
}

/** What publishing `to` does to the configurations saved on `from` (wireframe D26). */
export interface VersionImpact {
  /** Configurations saved on `from`. */
  total: number;
  same: number;
  priceChanged: number;
  /** Mean change of the price over the configurations whose price changes, in basis points (+210 = +2.1 %). */
  averageChangeBasisPoints: number | null;
  /** Valid or incomplete on `from`, invalid on `to`. */
  invalid: number;
}

export const configurationService = {
  /**
   * Saves a new configuration on a published version, or updates one (same version: a saved
   * configuration never moves to another version by itself). `date` is the price date. `customerId`, on a new one:
   * who it is for, whose price list then applies.
   */
  async save(
    db: Db,
    ctx: ServiceContext,
    p: { versionId: string; input: unknown; date: string; configurationId?: string; customerId?: string | null },
  ) {
    assertCan(ctx, "quote:create");
    const { name, selections } = parseInput(p.input);
    return tenant(db, ctx, async (tx) => {
      const { version, document } = await versionDocument(tx, p.versionId);
      // The configuration's customer, once it has one, prices it with their list (ADR 0020).
      const [saved] = p.configurationId
        ? await tx
            .select({ customerId: configurations.customerId })
            .from(configurations)
            .where(eq(configurations.id, p.configurationId))
        : [];
      const customerId = p.configurationId ? (saved?.customerId ?? null) : (p.customerId ?? null);
      if (customerId && !p.configurationId) {
        const [known] = await tx
          .select({ id: schema.customers.id })
          .from(schema.customers)
          .where(eq(schema.customers.id, customerId));
        if (!known) throw new ServiceError("not_found", "customer not found");
      }
      const result = runEngine(document, selections, p.date, customerId, await orgPricing(tx, customerId));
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
        const code = configurationCode(row.number, row.createdAt);
        await recordAudit(tx, ctx, {
          action: "configuration.saved",
          subject: { type: "configuration", id: row.id, label: `${code} · ${row.name}` },
          details: { status: row.status },
        });
        return { ...row, code };
      }
      // A deprecated version takes no new configuration from its day on (D28); the date is the save's, so the answer
      // depends on the inputs alone.
      const [deprecated] = await tx
        .select({ from: schema.modelVersionDeprecations.fromDate, by: modelVersions.number })
        .from(schema.modelVersionDeprecations)
        .innerJoin(modelVersions, eq(modelVersions.id, schema.modelVersionDeprecations.replacedBy))
        .where(eq(schema.modelVersionDeprecations.versionId, version.id));
      if (deprecated && p.date >= deprecated.from)
        throw new ServiceError("conflict", `version deprecated from ${deprecated.from}: use v${deprecated.by}`, {
          replacedBy: deprecated.by,
        });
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
          customerId,
          createdBy: ctx.userId,
        })
        .returning();
      if (!row) throw new ServiceError("conflict", "configuration not saved");
      const code = configurationCode(row.number, row.createdAt);
      await recordAudit(tx, ctx, {
        action: "configuration.saved",
        subject: { type: "configuration", id: row.id, label: `${code} · ${row.name}` },
        details: { status: row.status, created: true },
      });
      return { ...row, code };
    });
  },

  /**
   * Wireframe D26: runs every configuration saved on `fromVersionId` on both versions, at the same price
   * date, and counts which stay the same, which change price and which become invalid. Read only: a
   * configuration never moves to another version by itself.
   */
  async impactOf(
    db: Db,
    ctx: ServiceContext,
    p: { fromVersionId: string; toVersionId: string; date: string },
  ): Promise<VersionImpact> {
    assertCan(ctx, "model:read");
    return tenant(db, ctx, async (tx) => {
      const from = await versionDocument(tx, p.fromVersionId);
      const to = await versionDocument(tx, p.toVersionId);
      if (from.version.productId !== to.version.productId)
        throw new ServiceError("invalid", "versions belong to different products");
      const rows = await tx
        .select({ selections: configurations.selections })
        .from(configurations)
        .where(eq(configurations.modelVersionId, p.fromVersionId))
        .orderBy(configurations.number);
      const impact: VersionImpact = {
        total: rows.length,
        same: 0,
        priceChanged: 0,
        averageChangeBasisPoints: null,
        invalid: 0,
      };
      let changeSum = 0n;
      for (const r of rows) {
        const selections = SelectionsSchema.parse(r.selections);
        const before = runEngine(from.document, selections, p.date);
        const after = runEngine(to.document, selections, p.date);
        if (after.evaluation.status === "invalid" && before.evaluation.status !== "invalid") impact.invalid++;
        else if (before.price.ok && after.price.ok && before.price.gross !== after.price.gross) {
          impact.priceChanged++;
          const a = BigInt(before.price.gross);
          if (a !== 0n) changeSum += ((BigInt(after.price.gross) - a) * 10_000n) / a;
        } else impact.same++;
      }
      if (impact.priceChanged) impact.averageChangeBasisPoints = Number(changeSum / BigInt(impact.priceChanged));
      return impact;
    });
  },

  /** Wireframe G1: newest first. */
  /**
   * The organization's configurations, newest first (wireframe G1): with who made it, whether a quote was made from
   * it, and the product's latest version, so a list can say when one is on an older version.
   */
  async list(db: Db, ctx: ServiceContext) {
    assertCan(ctx, "quote:create");
    return tenant(db, ctx, async (tx) => {
      const rows = await tx
        .select({
          id: configurations.id,
          number: configurations.number,
          name: configurations.name,
          source: configurations.source,
          status: configurations.status,
          gross: configurations.gross,
          currency: configurations.currency,
          createdAt: configurations.createdAt,
          updatedAt: configurations.updatedAt,
          createdBy: configurations.createdBy,
          productName: products.name,
          versionNumber: modelVersions.number,
          latestVersion: sql<number>`(select max(v.number) from model_versions v where v.product_id = ${configurations.productId})`,
          quoted: sql<boolean>`exists (select 1 from quotes q where q.configuration_id = ${configurations.id})`,
        })
        .from(configurations)
        .innerJoin(products, eq(products.id, configurations.productId))
        .innerJoin(modelVersions, eq(modelVersions.id, configurations.modelVersionId))
        .orderBy(desc(configurations.updatedAt));
      const people = await tx
        .select({ id: schema.user.id, name: personLabel })
        .from(schema.member)
        .innerJoin(schema.user, eq(schema.member.userId, schema.user.id))
        .where(eq(schema.member.organizationId, ctx.organizationId));
      return rows.map((r) => ({
        ...r,
        code: configurationCode(r.number, r.createdAt),
        author: people.find((u) => u.id === r.createdBy)?.name ?? "—",
        stale: Number(r.latestVersion) > r.versionNumber,
      }));
    });
  },

  async get(db: Db, ctx: ServiceContext, id: string): Promise<ConfigurationView> {
    assertCan(ctx, "quote:create");
    return tenant(db, ctx, async (tx) => {
      const [c] = await tx.select().from(configurations).where(eq(configurations.id, id));
      if (!c) throw new ServiceError("not_found", "configuration not found");
      const { version, document } = await versionDocument(tx, c.modelVersionId);
      const [p] = await tx
        .select({ name: products.name, key: products.key })
        .from(products)
        .where(eq(products.id, c.productId));
      const [latest] = await tx
        .select({ n: max(modelVersions.number) })
        .from(modelVersions)
        .where(eq(modelVersions.productId, c.productId));
      return {
        id: c.id,
        code: configurationCode(c.number, c.createdAt),
        name: c.name,
        productId: c.productId,
        productName: p?.name ?? "",
        productKey: p?.key ?? "",
        versionId: version.id,
        versionNumber: version.number,
        versionSha: version.documentSha256,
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
