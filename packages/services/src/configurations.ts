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
  netOfGross,
  type OrgPriceList,
  type PriceResult,
  price,
  type Selections,
  SelectionsSchema,
  selectOrgPriceList,
  selectPriceList,
} from "@cpq-platform/engine";
import { desc, eq, inArray, isNotNull, max, sql } from "drizzle-orm";
import { recordAudit } from "./audit.ts";
import { assertCan, type ServiceContext, ServiceError } from "./context.ts";
import { personLabel } from "./people.ts";
import { orgListsAt, orgPricing } from "./price-lists.ts";
import { traced } from "./trace.ts";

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

/**
 * The organization's number behind a code, or null when the text is no code: the inverse of `configurationCode`, so a
 * code finds its configuration without a search. Typed codes are forgiving as Crockford's alphabet is: lower case, I and
 * L for 1, O for 0, spaces and dashes anywhere. The month is returned too, to check against the row.
 */
export function configurationNumber(code: string): { number: number; yymm: string } | null {
  const plain = code.toUpperCase().replace(/[\s-]/g, "").replace(/[IL]/g, "1").replace(/O/g, "0");
  const m = /^CFG(\d{4})([0-9A-Z]{3,6})$/.exec(plain);
  if (!m?.[1] || !m[2]) return null;
  const tail = m[2];
  let x = 0n;
  for (const ch of tail) {
    const d = CODE_ALPHABET.indexOf(ch);
    if (d < 0) return null;
    x = x * 32n + BigInt(d);
  }
  const space = 32n ** BigInt(tail.length);
  const n = Number((x * inverse(0x2f5bn, space)) % space);
  // A shorter code exists for every number that fits it: a wider one for a small number was never issued.
  if (tail.length > 3 && n < 32 ** (tail.length - 1)) return null;
  return { number: n, yymm: m[1] };
}

/** The inverse of an odd `a` modulo a power of two. */
function inverse(a: bigint, m: bigint): bigint {
  let [r0, r1, s0, s1] = [m, a % m, 0n, 1n];
  while (r1 !== 0n) {
    const q = r0 / r1;
    [r0, r1] = [r1, r0 - q * r1];
    [s0, s1] = [s1, s0 - q * s1];
  }
  return ((s0 % m) + m) % m;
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
  return traced("engine.run", { "cpq.selections": Object.keys(selections).length, "cpq.date": date }, (span) => {
    const cm = compile(document.model);
    const evaluation: Evaluation = evaluate(cm, selections);
    const own: PriceResult = price(cm, document.priceLists, selections, {
      date,
      ...(customerId ? { customerId } : {}),
    });
    const orgList =
      own.ok && pricing ? selectOrgPriceList(pricing.lists, { date, assigned: pricing.assigned }) : undefined;
    const priced = orgList ? applyOrgPriceList(own, orgList) : own;
    span.setAttributes({
      "cpq.status": evaluation.status,
      "cpq.priced": priced.ok,
      "cpq.org_price_list": Boolean(priced.ok && orgList),
    });
    return { evaluation, price: priced, orgList: priced.ok ? (orgList ?? null) : null };
  });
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

/** G14: a configuration found by its code, priced today on its version and, when newer, on the latest one. */
export interface CodeLookup {
  id: string;
  code: string;
  name: string;
  source: "team" | "widget";
  createdAt: Date;
  productName: string;
  /** The customer it is for, or the person who sent it from the site. */
  customer: string | null;
  own: CodePrice;
  /** Null when its version is the latest. */
  latest: CodePrice | null;
}

export interface CodePrice {
  number: number;
  status: string;
  /** Without VAT, as the configurator shows it. */
  net: string | null;
  currency: string | null;
}

/** What the configurations saved on a version become on another document: a version's, or a draft's (board M5). */
export async function impactOn(
  tx: Tx,
  p: { versionId: string; from: Parameters<typeof runEngine>[0]; to: Parameters<typeof runEngine>[0]; date: string },
): Promise<VersionImpact> {
  const rows = await tx
    .select({ selections: configurations.selections })
    .from(configurations)
    .where(eq(configurations.modelVersionId, p.versionId))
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
    const before = runEngine(p.from, selections, p.date);
    const after = runEngine(p.to, selections, p.date);
    if (after.evaluation.status === "invalid" && before.evaluation.status !== "invalid") impact.invalid++;
    else if (before.price.ok && after.price.ok && before.price.gross !== after.price.gross) {
      impact.priceChanged++;
      const a = BigInt(before.price.gross);
      if (a !== 0n) changeSum += ((BigInt(after.price.gross) - a) * 10_000n) / a;
    } else impact.same++;
  }
  if (impact.priceChanged) impact.averageChangeBasisPoints = Number(changeSum / BigInt(impact.priceChanged));
  return impact;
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
      return impactOn(tx, { versionId: p.fromVersionId, from: from.document, to: to.document, date: p.date });
    });
  },

  /** Wireframe G1: newest first. */
  /**
   * The organization's configurations, newest first (wireframe G1): with who made it, whether a quote was made from
   * it, and the product's latest version, so a list can say when one is on an older version. The price without VAT is
   * a question of its own (`nets`): what only counts the rows does not pay for it.
   */
  async list(db: Db, ctx: ServiceContext) {
    assertCan(ctx, "quote:read");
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
          productKey: products.key,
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

  /**
   * The saved prices without VAT, by configuration (G1). A configuration keeps its gross alone, so its net is read
   * back at the VAT of the list that applied when it was saved: the organization's (ADR 0020), else the product's.
   * One whose gross that VAT does not explain is left out: the list then says its price includes VAT.
   */
  async nets(db: Db, ctx: ServiceContext): Promise<Map<string, string>> {
    assertCan(ctx, "quote:read");
    return tenant(db, ctx, async (tx) => {
      const rows = await tx
        .select({
          id: configurations.id,
          gross: configurations.gross,
          currency: configurations.currency,
          updatedAt: configurations.updatedAt,
          versionId: configurations.modelVersionId,
          assigned: schema.customers.priceListId,
        })
        .from(configurations)
        .leftJoin(schema.customers, eq(schema.customers.id, configurations.customerId))
        .where(isNotNull(configurations.gross));
      const used = [...new Set(rows.map((r) => r.versionId))];
      if (!used.length) return new Map();
      const documents = await tx
        .select({
          id: modelVersions.id,
          modelId: sql<string>`${modelVersions.document}->'model'->>'id'`,
          priceLists: sql<unknown[]>`${modelVersions.document}->'priceLists'`,
        })
        .from(modelVersions)
        .where(inArray(modelVersions.id, used));
      const byVersion = new Map(documents.map((d) => [d.id, d]));
      const orgAt = await orgListsAt(tx);
      const out = new Map<string, string>();
      for (const r of rows) {
        const doc = byVersion.get(r.versionId);
        if (!doc || r.gross === null) continue;
        const date = r.updatedAt.toISOString().slice(0, 10);
        const list =
          selectOrgPriceList(orgAt(r.updatedAt), { date, assigned: r.assigned }) ??
          selectPriceList({ model: { id: doc.modelId } }, doc.priceLists, { date });
        if (!list || list.currency !== r.currency) continue;
        const net = netOfGross(BigInt(r.gross), list.vatBasisPoints, list.rounding);
        if (net !== null) out.set(r.id, net.toString());
      }
      return out;
    });
  },

  async get(db: Db, ctx: ServiceContext, id: string): Promise<ConfigurationView> {
    assertCan(ctx, "quote:read");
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

  /**
   * G14 «Apri da codice»: the configuration a code names, read by the code alone, with what it would cost today on its
   * own version and on the product's latest one: same selections, same customer, the engine decides both. Not found
   * when the code is no code, belongs to another organization, or its month does not match.
   */
  async byCode(db: Db, ctx: ServiceContext, p: { code: string; date: string }): Promise<CodeLookup> {
    assertCan(ctx, "quote:read");
    const wanted = configurationNumber(p.code);
    if (!wanted) throw new ServiceError("not_found", "no configuration with this code");
    return tenant(db, ctx, async (tx) => {
      const [c] = await tx.select().from(configurations).where(eq(configurations.number, wanted.number));
      if (!c || configurationCode(c.number, c.createdAt).slice(4, 8) !== wanted.yymm)
        throw new ServiceError("not_found", "no configuration with this code");
      const own = await versionDocument(tx, c.modelVersionId);
      const [latest] = await tx
        .select({ id: modelVersions.id })
        .from(modelVersions)
        .where(eq(modelVersions.productId, c.productId))
        .orderBy(desc(modelVersions.number))
        .limit(1);
      const current = latest && latest.id !== own.version.id ? await versionDocument(tx, latest.id) : own;
      const [product] = await tx.select({ name: products.name }).from(products).where(eq(products.id, c.productId));
      const [customer] = c.customerId
        ? await tx
            .select({ name: schema.customers.name })
            .from(schema.customers)
            .where(eq(schema.customers.id, c.customerId))
        : [];
      const [request] = await tx
        .select({ name: schema.siteRequests.name })
        .from(schema.siteRequests)
        .where(eq(schema.siteRequests.configurationId, c.id))
        .orderBy(desc(schema.siteRequests.createdAt))
        .limit(1);
      const selections = SelectionsSchema.parse(c.selections);
      const pricing = await orgPricing(tx, c.customerId);
      const priced = (document: DraftDocument) => {
        const r = runEngine(document, selections, p.date, c.customerId, pricing);
        return {
          status: r.evaluation.status,
          net: r.price.ok ? r.price.net : null,
          currency: r.price.ok ? r.price.currency : null,
        };
      };
      return {
        id: c.id,
        code: configurationCode(c.number, c.createdAt),
        name: c.name,
        source: c.source,
        createdAt: c.createdAt,
        productName: product?.name ?? "",
        customer: customer?.name ?? request?.name ?? null,
        own: { number: own.version.number, ...priced(own.document) },
        latest: current === own ? null : { number: current.version.number, ...priced(current.document) },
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
