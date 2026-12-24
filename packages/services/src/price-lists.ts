/**
 * Organization price lists (ADR 0020, boards D30, D31; F5.1.5, F5.1.6). A list is edited in `price_lists`; saving it
 * publishes an immutable version whose document the engine applies (`applyOrgPriceList`). The engine picks the
 * list for a date and a customer among the latest version of each list.
 */

import { type Db, schema, type Tx, withTenant } from "@cpq-platform/db";
import {
  DraftDocumentSchema,
  type OrgPriceList,
  OrgPriceListSchema,
  type Selections,
  selectOrgPriceList,
} from "@cpq-platform/engine";
import { asc, count, desc, eq, isNotNull, max } from "drizzle-orm";
import { recordAudit } from "./audit.ts";
import { runEngine } from "./configurations.ts";
import { assertCan, type ServiceContext, ServiceError } from "./context.ts";
import { organizationSettingsService } from "./organization-settings.ts";

const { priceLists, priceListVersions, customers, configurations, modelVersions, products } = schema;

const tenant = <T>(db: Db, ctx: ServiceContext, fn: (tx: Tx) => Promise<T>) =>
  withTenant(db, { organizationId: ctx.organizationId, readOnly: ctx.readOnly === true }, fn);

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** What D31 edits. A percentage in basis points (−3500 = 35% off); a fixed rate as 0,94 = 94/100. */
export interface PriceListInput {
  name: string;
  baseListId?: string | null;
  basisPoints: number;
  currency: string;
  rate?: { numerator: number; denominator: number } | null;
  rounding: "halfUp" | "halfEven";
  vatBasisPoints: number;
  audience: "everyone" | "assigned";
  validFrom?: string | null;
  validTo?: string | null;
}

export type PriceListField = "name" | "basisPoints" | "currency" | "rate" | "vatBasisPoints" | "validity" | "base";

export class PriceListInputError extends ServiceError {
  constructor(readonly field: PriceListField) {
    super("invalid", `price list ${field} is not valid`);
  }
}

/** Where a list stands (D30): never saved, expired, or in use. */
export type PriceListStatus = "draft" | "expired" | "active";

export interface PriceListRow {
  id: string;
  name: string;
  baseListId: string | null;
  baseName: string | null;
  basisPoints: number;
  currency: string;
  rate: { numerator: number; denominator: number } | null;
  rounding: "halfUp" | "halfEven";
  vatBasisPoints: number;
  audience: "everyone" | "assigned";
  validFrom: string | null;
  validTo: string | null;
  /** Its latest published version, null while it is a draft. */
  version: number | null;
  status: PriceListStatus;
  /** Customers given this list (G7). */
  customers: number;
  updatedAt: Date;
}

/** The base currency the organization's products are priced in, for a list with a fixed rate. */
const BASE_CURRENCY = "EUR";

/** The percentages of a list and the one it starts from, composed: −35% on +10% is −28,5%, in basis points. */
export function composeBasisPoints(own: number, base: number) {
  const n = (10000 + own) * (10000 + base);
  return Math.round(n / 10000) - 10000;
}

export function statusOf(r: { version: number | null; validTo: string | null }, today: string): PriceListStatus {
  if (r.version === null) return "draft";
  return r.validTo !== null && r.validTo < today ? "expired" : "active";
}

function clean(p: PriceListInput) {
  const name = p.name.trim();
  if (!name || name.length > 120) throw new PriceListInputError("name");
  if (!Number.isInteger(p.basisPoints) || p.basisPoints < -10000 || p.basisPoints > 100000)
    throw new PriceListInputError("basisPoints");
  const currency = p.currency.trim().toUpperCase();
  if (!/^[A-Z]{3}$/.test(currency)) throw new PriceListInputError("currency");
  const rate = p.rate ?? null;
  if (
    rate &&
    !(
      Number.isInteger(rate.numerator) &&
      rate.numerator > 0 &&
      Number.isInteger(rate.denominator) &&
      rate.denominator > 0
    )
  )
    throw new PriceListInputError("rate");
  if (currency !== BASE_CURRENCY && !rate) throw new PriceListInputError("rate");
  if (!Number.isInteger(p.vatBasisPoints) || p.vatBasisPoints < 0 || p.vatBasisPoints > 10000)
    throw new PriceListInputError("vatBasisPoints");
  const validFrom = p.validFrom || null;
  const validTo = p.validTo || null;
  if ((validFrom && !ISO_DATE.test(validFrom)) || (validTo && !ISO_DATE.test(validTo)))
    throw new PriceListInputError("validity");
  if (validFrom && validTo && validTo < validFrom) throw new PriceListInputError("validity");
  return {
    name,
    baseListId: p.baseListId || null,
    basisPoints: p.basisPoints,
    currency,
    rateNumerator: currency === BASE_CURRENCY ? null : (rate?.numerator ?? null),
    rateDenominator: currency === BASE_CURRENCY ? null : (rate?.denominator ?? null),
    rounding: p.rounding === "halfEven" ? ("halfEven" as const) : ("halfUp" as const),
    vatBasisPoints: p.vatBasisPoints,
    audience: p.audience === "assigned" ? ("assigned" as const) : ("everyone" as const),
    validFrom,
    validTo,
  };
}

async function latestVersions(tx: Tx) {
  const rows = await tx
    .select({
      id: priceListVersions.id,
      priceListId: priceListVersions.priceListId,
      version: priceListVersions.version,
      document: priceListVersions.document,
    })
    .from(priceListVersions)
    .orderBy(asc(priceListVersions.priceListId), desc(priceListVersions.version));
  const latest = new Map<string, (typeof rows)[number]>();
  for (const r of rows) if (!latest.has(r.priceListId)) latest.set(r.priceListId, r);
  return [...latest.values()];
}

/** The lists as they stood at a moment: the latest version of each that was published by then. */
export async function orgListsAt(tx: Tx): Promise<(at: Date) => OrgPriceList[]> {
  const rows = await tx
    .select({ document: priceListVersions.document, publishedAt: priceListVersions.publishedAt })
    .from(priceListVersions)
    .orderBy(asc(priceListVersions.version));
  const versions = rows.map((r) => ({ at: r.publishedAt, list: OrgPriceListSchema.parse(r.document) }));
  return (at) => [...new Map(versions.filter((v) => v.at <= at).map((v) => [v.list.id, v.list])).values()];
}

/** The lists the engine chooses from (the latest version of each), and the version row behind each, for the quote. */
export interface OrgPricing {
  lists: OrgPriceList[];
  versionIdOf: (list: { id: string; version: number }) => string | null;
  /** The customer's own list, if they have one. */
  assigned: string | null;
}

/** The pricing a configuration of `customerId` is priced with, inside the caller's tenant transaction. */
export async function orgPricing(tx: Tx, customerId: string | null): Promise<OrgPricing> {
  const latest = await latestVersions(tx);
  let assigned: string | null = null;
  if (customerId) {
    const [c] = await tx.select({ list: customers.priceListId }).from(customers).where(eq(customers.id, customerId));
    assigned = c?.list ?? null;
  }
  const ids = new Map(latest.map((v) => [`${v.priceListId}@${v.version}`, v.id]));
  return {
    lists: latest.map((v) => OrgPriceListSchema.parse(v.document)),
    versionIdOf: (l) => ids.get(`${l.id}@${l.version}`) ?? null,
    assigned,
  };
}

/**
 * The one list a configuration of `customerId` is priced with on `date`, for a browser that prices as the person
 * chooses: the same the server applies on saving. Only this list leaves the server, never the other customers'.
 */
export async function orgPriceListFor(tx: Tx, customerId: string | null, date: string): Promise<OrgPriceList | null> {
  const { lists, assigned } = await orgPricing(tx, customerId);
  return selectOrgPriceList(lists, { date, assigned }) ?? null;
}

/** One published version's document, to price a quote again with the list it was issued with. */
export async function orgPriceListVersion(tx: Tx, versionId: string): Promise<OrgPriceList> {
  const [v] = await tx.select().from(priceListVersions).where(eq(priceListVersions.id, versionId));
  if (!v) throw new ServiceError("not_found", "price list version not found");
  return OrgPriceListSchema.parse(v.document);
}

export const priceListService = {
  /** D30: every list, by name, with its latest version, where it stands and how many customers have it. */
  async list(db: Db, ctx: ServiceContext, today: string): Promise<PriceListRow[]> {
    return tenant(db, ctx, async (tx) => {
      const rows = await tx.select().from(priceLists).orderBy(asc(priceLists.name));
      const versions = await tx
        .select({ id: priceListVersions.priceListId, version: max(priceListVersions.version) })
        .from(priceListVersions)
        .groupBy(priceListVersions.priceListId);
      const given = await tx
        .select({ id: customers.priceListId, n: count() })
        .from(customers)
        .where(isNotNull(customers.priceListId))
        .groupBy(customers.priceListId);
      const v = new Map(versions.map((r) => [r.id, r.version]));
      const g = new Map(given.map((r) => [r.id, r.n]));
      const names = new Map(rows.map((r) => [r.id, r.name]));
      return rows.map((r) => {
        const version = v.get(r.id) ?? null;
        return {
          id: r.id,
          name: r.name,
          baseListId: r.baseListId,
          baseName: r.baseListId ? (names.get(r.baseListId) ?? null) : null,
          basisPoints: r.basisPoints,
          currency: r.currency,
          rate:
            r.rateNumerator && r.rateDenominator
              ? { numerator: r.rateNumerator, denominator: r.rateDenominator }
              : null,
          rounding: r.rounding,
          vatBasisPoints: r.vatBasisPoints,
          audience: r.audience,
          validFrom: r.validFrom,
          validTo: r.validTo,
          version,
          status: statusOf({ version, validTo: r.validTo }, today),
          customers: g.get(r.id) ?? 0,
          updatedAt: r.updatedAt,
        };
      });
    });
  },

  async get(db: Db, ctx: ServiceContext, id: string, today: string): Promise<PriceListRow> {
    const row = (await this.list(db, ctx, today)).find((r) => r.id === id);
    if (!row) throw new ServiceError("not_found", "price list not found");
    return row;
  },

  /** D30's «Nuovo listino»: a draft with the base terms, nothing published yet. */
  async create(db: Db, ctx: ServiceContext, p: { name: string; from?: string | null }) {
    assertCan(ctx, "model:edit");
    const name = p.name.trim();
    if (!name || name.length > 120) throw new PriceListInputError("name");
    return tenant(db, ctx, async (tx) => {
      const [taken] = await tx.select({ id: priceLists.id }).from(priceLists).where(eq(priceLists.name, name));
      if (taken) throw new ServiceError("conflict", "a price list with this name exists");
      const source = p.from ? (await tx.select().from(priceLists).where(eq(priceLists.id, p.from)))[0] : undefined;
      if (p.from && !source) throw new ServiceError("not_found", "price list not found");
      const [row] = await tx
        .insert(priceLists)
        .values({
          organizationId: ctx.organizationId,
          name,
          ...(source
            ? {
                baseListId: source.baseListId,
                basisPoints: source.basisPoints,
                currency: source.currency,
                rateNumerator: source.rateNumerator,
                rateDenominator: source.rateDenominator,
                rounding: source.rounding,
                vatBasisPoints: source.vatBasisPoints,
                audience: source.audience,
                validFrom: source.validFrom,
                validTo: source.validTo,
              }
            : // The organization's own VAT rate (board C9).
              { vatBasisPoints: (await organizationSettingsService.defaults(tx, ctx.organizationId)).vatBasisPoints }),
          createdBy: ctx.userId,
        })
        .returning({ id: priceLists.id, name: priceLists.name });
      if (!row) throw new ServiceError("invalid", "price list not created");
      await recordAudit(tx, ctx, {
        action: "price_list.created",
        subject: { type: "price_list", id: row.id, label: row.name },
      });
      return row;
    });
  },

  /**
   * D31's «Salva»: the terms, and a new published version the engine applies from now on. A list that starts from
   * another stores the composed percentage, so it never depends on a later change of that one.
   */
  async save(db: Db, ctx: ServiceContext, id: string, p: PriceListInput) {
    assertCan(ctx, "model:edit");
    const v = clean(p);
    return tenant(db, ctx, async (tx) => {
      const [current] = await tx.select().from(priceLists).where(eq(priceLists.id, id)).for("update");
      if (!current) throw new ServiceError("not_found", "price list not found");
      const [taken] = await tx.select({ id: priceLists.id }).from(priceLists).where(eq(priceLists.name, v.name));
      if (taken && taken.id !== id) throw new ServiceError("conflict", "a price list with this name exists");
      let basisPoints = v.basisPoints;
      if (v.baseListId) {
        if (v.baseListId === id) throw new PriceListInputError("base");
        const [base] = (await latestVersions(tx)).filter((x) => x.priceListId === v.baseListId);
        if (!base) throw new PriceListInputError("base");
        const doc = OrgPriceListSchema.parse(base.document);
        // A chain stops at one step: the base's own percentage is already composed.
        basisPoints = composeBasisPoints(v.basisPoints, doc.basisPoints);
      }
      await tx
        .update(priceLists)
        .set({ ...v, updatedAt: new Date() })
        .where(eq(priceLists.id, id));
      const [{ last } = { last: 0 }] = await tx
        .select({ last: max(priceListVersions.version) })
        .from(priceListVersions)
        .where(eq(priceListVersions.priceListId, id));
      const version = (last ?? 0) + 1;
      const document: OrgPriceList = OrgPriceListSchema.parse({
        schemaVersion: 1,
        id,
        version,
        name: v.name,
        currency: v.currency,
        basisPoints,
        ...(v.rateNumerator && v.rateDenominator
          ? { rate: { from: BASE_CURRENCY, numerator: v.rateNumerator, denominator: v.rateDenominator } }
          : {}),
        rounding: v.rounding,
        vatBasisPoints: v.vatBasisPoints,
        audience: v.audience,
        ...(v.validFrom ? { validFrom: v.validFrom } : {}),
        ...(v.validTo ? { validTo: v.validTo } : {}),
      });
      await tx.insert(priceListVersions).values({
        organizationId: ctx.organizationId,
        priceListId: id,
        version,
        document,
        publishedBy: ctx.userId,
      });
      await recordAudit(tx, ctx, {
        action: "price_list.published",
        subject: { type: "price_list", id, label: v.name },
        details: { version },
      });
      return { id, version };
    });
  },

  /** A draft made by mistake goes away for good. A list that was ever published stays: quotes keep its versions. */
  async deleteDraft(db: Db, ctx: ServiceContext, id: string) {
    assertCan(ctx, "model:edit");
    return tenant(db, ctx, async (tx) => {
      const [current] = await tx.select().from(priceLists).where(eq(priceLists.id, id)).for("update");
      if (!current) throw new ServiceError("not_found", "price list not found");
      const published = await tx.$count(priceListVersions, eq(priceListVersions.priceListId, id));
      const based = await tx.$count(priceLists, eq(priceLists.baseListId, id));
      if (published || based) throw new ServiceError("conflict", "only a draft no other list starts from is deleted");
      await tx.delete(priceLists).where(eq(priceLists.id, id));
      await recordAudit(tx, ctx, {
        action: "price_list.deleted",
        subject: { type: "price_list", id, label: current.name },
      });
      return { id };
    });
  },

  /** The lists a customer can be given (G17's select): every list that has been published. */
  async published(db: Db, ctx: ServiceContext) {
    return tenant(db, ctx, async (tx) => {
      const latest = await latestVersions(tx);
      return latest
        .map((v) => OrgPriceListSchema.parse(v.document))
        .map((d) => ({ id: d.id, name: d.name, basisPoints: d.basisPoints, audience: d.audience }))
        .sort((a, b) => a.name.localeCompare(b.name, "it"));
    });
  },

  /** The list the configurator prices with (G2): the customer's (the saved configuration's, or the one it is being made for), else the one for everyone. */
  async forConfigurator(
    db: Db,
    ctx: ServiceContext,
    p: { date: string; configurationId?: string; customerId?: string | null },
  ): Promise<OrgPriceList | null> {
    assertCan(ctx, "model:read");
    return tenant(db, ctx, async (tx) => {
      const [c] = p.configurationId
        ? await tx
            .select({ customerId: configurations.customerId })
            .from(configurations)
            .where(eq(configurations.id, p.configurationId))
        : [];
      return orgPriceListFor(tx, p.configurationId ? (c?.customerId ?? null) : (p.customerId ?? null), p.date);
    });
  },

  /**
   * D31's «Prova»: the latest saved configuration with a price, priced by the engine without the list and with its
   * latest version, on `date`. Null when nothing is saved yet or the list has no version.
   */
  async trial(db: Db, ctx: ServiceContext, id: string, date: string) {
    return tenant(db, ctx, async (tx) => {
      const [latest] = (await latestVersions(tx)).filter((v) => v.priceListId === id);
      if (!latest) return null;
      const list = OrgPriceListSchema.parse(latest.document);
      const saved = await tx
        .select({
          name: configurations.name,
          selections: configurations.selections,
          document: modelVersions.document,
          product: products.name,
        })
        .from(configurations)
        .innerJoin(modelVersions, eq(modelVersions.id, configurations.modelVersionId))
        .innerJoin(products, eq(products.id, configurations.productId))
        .where(isNotNull(configurations.gross))
        .orderBy(desc(configurations.updatedAt))
        .limit(5);
      for (const c of saved) {
        const document = DraftDocumentSchema.parse(c.document);
        const started = performance.now();
        const before = runEngine(document, c.selections as Selections, date);
        const after = runEngine(document, c.selections as Selections, date, null, { lists: [list], assigned: list.id });
        const ms = Math.max(1, Math.round(performance.now() - started));
        if (before.price.ok && after.price.ok)
          return {
            label: `${c.product} · ${c.name}`,
            before: before.price.net,
            beforeCurrency: before.price.currency,
            after: after.price.net,
            afterCurrency: after.price.currency,
            ms,
          };
      }
      return null;
    });
  },

  async count(db: Db, ctx: ServiceContext) {
    return tenant(db, ctx, async (tx) => (await tx.select({ n: count() }).from(priceLists))[0]?.n ?? 0);
  },
};
