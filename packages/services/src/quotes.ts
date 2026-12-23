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
  roundDiv,
  type Selections,
} from "@cpq-platform/engine";
import { and, asc, desc, eq, max, sql } from "drizzle-orm";
import { recordAudit } from "./audit.ts";
import { brandService } from "./brand.ts";
import { configurationCode, runEngine } from "./configurations.ts";
import { assertCan, type ServiceContext, ServiceError } from "./context.ts";
import { sha256 } from "./models.ts";
import { orgPriceListVersion, orgPricing } from "./price-lists.ts";
import { emitEvent, quoteEventData } from "./webhooks.ts";

const { configurations, customers, modelVersions, products, quoteEvents, quoteExtras, quotePositions, quotes } = schema;

const tenant = <T>(db: Db, ctx: ServiceContext, fn: (tx: Tx) => Promise<T>) =>
  withTenant(db, { organizationId: ctx.organizationId, readOnly: ctx.readOnly === true }, fn);

/** The code people read, as the boards write it (G4, G5): PR-2026-0412, the year it was issued and its number. */
export const quoteCode = (n: number, createdAt: Date) =>
  `PR-${createdAt.getUTCFullYear()}-${String(n).padStart(4, "0")}`;

/** How long a sent quote holds, in days: past it, a quote nobody answered has expired. */
export const QUOTE_VALIDITY_DAYS = 30;
const DAY = 86_400_000;

export type QuoteEventKind = "sent" | "accepted" | "declined";
/** Where a quote stands: its latest event, or expired when it was sent and nobody answered in time. */
export type QuoteStatus = "draft" | "sent" | "accepted" | "declined" | "expired";

/** A quote's status from its events (oldest first), at `now`; `expiresAt` while it waits for an answer. */
export function quoteStatus(events: { kind: QuoteEventKind; at: Date }[], now: Date) {
  const last = events.at(-1);
  const sent = events.findLast((e) => e.kind === "sent");
  if (!last) return { status: "draft" as QuoteStatus, sentAt: null, expiresAt: null };
  if (last.kind !== "sent") return { status: last.kind as QuoteStatus, sentAt: sent?.at ?? null, expiresAt: null };
  const expiresAt = new Date(last.at.getTime() + QUOTE_VALIDITY_DAYS * DAY);
  return { status: (now > expiresAt ? "expired" : "sent") as QuoteStatus, sentAt: last.at, expiresAt };
}

export type QuoteRow = Awaited<ReturnType<typeof quoteService.list>>[number];

/**
 * The figures above the list (G5): open quotes and their total, sent this month, the acceptance rate of the quotes
 * answered or expired in the last 90 days, and those expiring within a week.
 */
export function quoteSummary(rows: QuoteRow[], now: Date) {
  const open = rows.filter((r) => r.status === "sent");
  const month = (d: Date) => `${d.getUTCFullYear()}-${d.getUTCMonth()}`;
  const recent = (d: Date | null) => d !== null && now.getTime() - d.getTime() <= 90 * DAY;
  const closed = rows.filter(
    (r) =>
      ((r.status === "accepted" || r.status === "declined") && recent(r.updatedAt)) ||
      (r.status === "expired" && recent(r.expiredAt)),
  );
  const accepted = closed.filter((r) => r.status === "accepted").length;
  return {
    open: open.length,
    openTotal: open.reduce((n, r) => n + BigInt(r.gross), 0n).toString(),
    currency: open[0]?.currency ?? rows[0]?.currency ?? "EUR",
    sentThisMonth: rows.filter((r) => r.sentAt && month(r.sentAt) === month(now)).length,
    acceptance: closed.length ? accepted / closed.length : null,
    expiringThisWeek: open.filter((r) => r.expiresAt && r.expiresAt.getTime() - now.getTime() <= 7 * DAY).length,
  };
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Who issued a quote, as it stood that day: the organization's name and, when its brand applies to documents (C38),
 * the brand the PDF wears. Frozen with the quote, so a brand changed later never changes a quote already sent.
 */
export interface QuoteIssuer {
  name: string;
  brand?: { primary: string | null; logo: string | null; hidePlatformName: boolean };
}

export interface QuoteView {
  id: string;
  code: string;
  configurationId: string;
  configurationCode: string;
  title: string;
  issuer: QuoteIssuer;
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
  /** Who issued it, and what happened since (G4's status), oldest first. */
  createdBy: string;
  events: { kind: QuoteEventKind; by: string; at: Date }[];
  status: QuoteStatus;
  expiresAt: Date | null;
  /** Every position (ADR 0021): position 1 is the quote's own snapshot above. */
  positions: QuotePositionView[];
  /** Transport, fitting, free lines (F5.2.5). */
  extras: QuoteExtraView[];
  /** Positions' net, extras' net, then the quote's net, VAT and gross. */
  totals: { positions: string; extras: string; net: string; vat: string; gross: string };
  /** The VAT rate the quote was priced with, in basis points (2200 = 22%): its first position's. */
  vatBasisPoints: number;
  /** The customer it is for, as their record reads now (the PDF's addressee); null when none is linked. */
  customer: QuoteCustomer | null;
}

export interface QuoteCustomer {
  name: string;
  vatNumber: string | null;
  taxCode: string | null;
  email: string | null;
  address: string | null;
  postalCode: string | null;
  city: string | null;
}

/** A quote's total (ADR 0021): each position's gross times its quantity, in minor units. */
export function positionsTotal(rows: { gross: string; quantity: number }[]) {
  return rows.reduce((n, r) => n + BigInt(r.gross) * BigInt(r.quantity), 0n).toString();
}

/** Every quote's number of positions and total, for the list (G5). */
async function positionTotals(tx: Tx) {
  const rows = await tx
    .select({ quoteId: quotePositions.quoteId, gross: quotePositions.gross, quantity: quotePositions.quantity })
    .from(quotePositions);
  const out = new Map<string, { positions: number; gross: string }>();
  for (const r of rows) {
    const t = out.get(r.quoteId) ?? { positions: 0, gross: "0" };
    out.set(r.quoteId, {
      positions: t.positions + 1,
      gross: (BigInt(t.gross) + BigInt(r.gross) * BigInt(r.quantity)).toString(),
    });
  }
  const extras = await tx
    .select({
      quoteId: quoteExtras.quoteId,
      amount: quoteExtras.amount,
      quantity: quoteExtras.quantity,
      bp: quoteExtras.vatBasisPoints,
    })
    .from(quoteExtras);
  for (const e of extras) {
    const t = out.get(e.quoteId);
    if (!t) continue;
    const net = BigInt(e.amount) * BigInt(e.quantity);
    const vat = roundDiv(net * BigInt(e.bp), 10000n, "halfUp");
    out.set(e.quoteId, { ...t, gross: (BigInt(t.gross) + net + vat).toString() });
  }
  return out;
}

/** A draft quote, or the error that says why it can't change: it was sent (ADR 0021). */
async function draftQuote(tx: Tx, quoteId: string) {
  const [q] = await tx.select().from(quotes).where(eq(quotes.id, quoteId));
  if (!q) throw new ServiceError("not_found", "quote not found");
  const [event] = await tx
    .select({ id: quoteEvents.id })
    .from(quoteEvents)
    .where(eq(quoteEvents.quoteId, quoteId))
    .limit(1);
  if (event) throw new ServiceError("conflict", "a sent quote cannot change", { status: "sent" });
  return q;
}

const QUANTITY = (n: number) => Number.isInteger(n) && n >= 1 && n <= 9999;

export interface QuotePositionView {
  id: string;
  number: number;
  quantity: number;
  configurationId: string;
  configurationCode: string;
  title: string;
  /** Its product and the version it was frozen on, to draw it (the PDF's plan). */
  productId: string;
  modelVersionId: string;
  productName: string;
  versionNumber: number;
  documentSha256: string;
  selections: Selections;
  evaluation: Evaluation;
  breakdown: PriceBreakdown;
  /** The model of its version, for labels. */
  document: DraftDocument;
  gross: string;
  /** Gross times quantity. */
  amount: string;
}

/** A quote's positions with their product, version and configuration code, in order (G13, G4). */
async function positionRows(tx: Tx, id: string) {
  return tx
    .select({
      p: quotePositions,
      productName: products.name,
      versionNumber: modelVersions.number,
      document: modelVersions.document,
      configurationNumber: configurations.number,
      configurationCreatedAt: configurations.createdAt,
    })
    .from(quotePositions)
    .innerJoin(products, eq(products.id, quotePositions.productId))
    .innerJoin(modelVersions, eq(modelVersions.id, quotePositions.modelVersionId))
    .innerJoin(configurations, eq(configurations.id, quotePositions.configurationId))
    .where(eq(quotePositions.quoteId, id))
    .orderBy(asc(quotePositions.number));
}

function positionView({ p, ...r }: Awaited<ReturnType<typeof positionRows>>[number]): QuotePositionView {
  const breakdown = p.breakdown as PriceBreakdown;
  return {
    id: p.id,
    number: p.number,
    quantity: p.quantity,
    configurationId: p.configurationId,
    configurationCode: configurationCode(r.configurationNumber, r.configurationCreatedAt),
    title: p.title,
    productId: p.productId,
    modelVersionId: p.modelVersionId,
    productName: r.productName,
    versionNumber: r.versionNumber,
    documentSha256: p.documentSha256,
    selections: p.selections as Selections,
    evaluation: p.evaluation as Evaluation,
    breakdown,
    document: DraftDocumentSchema.parse(r.document),
    gross: p.gross,
    amount: (BigInt(p.gross) * BigInt(p.quantity)).toString(),
  };
}

/** Net, VAT and gross of a quote: each position's times its quantity (ADR 0021). */
function positionSums(positions: Pick<QuotePositionView, "breakdown" | "quantity">[]) {
  const sum = (f: (b: PriceBreakdown) => string) =>
    positions.reduce((n, x) => n + BigInt(f(x.breakdown)) * BigInt(x.quantity), 0n).toString();
  return { net: sum((b) => b.net), vat: sum((b) => b.vat), gross: sum((b) => b.gross) };
}

export interface QuoteExtraView {
  id: string;
  number: number;
  label: string;
  detail: string | null;
  quantity: number;
  /** The price of one, in minor units, before VAT. */
  amount: string;
  vatBasisPoints: number;
  /** Amount times quantity, and its VAT rounded half up. */
  net: string;
  vat: string;
}

/** A quote's extra items in order, with their net and VAT (G13, F5.2.5). */
async function extraRows(tx: Tx, quoteId: string): Promise<QuoteExtraView[]> {
  const rows = await tx
    .select()
    .from(quoteExtras)
    .where(eq(quoteExtras.quoteId, quoteId))
    .orderBy(asc(quoteExtras.number));
  return rows.map((r) => {
    const net = BigInt(r.amount) * BigInt(r.quantity);
    return {
      id: r.id,
      number: r.number,
      label: r.label,
      detail: r.detail,
      quantity: r.quantity,
      amount: r.amount,
      vatBasisPoints: r.vatBasisPoints,
      net: net.toString(),
      vat: roundDiv(net * BigInt(r.vatBasisPoints), 10000n, "halfUp").toString(),
    };
  });
}

/** Net, VAT and gross of a whole quote: positions times their quantities, then the extra items (ADR 0021). */
function quoteTotals(positions: Pick<QuotePositionView, "breakdown" | "quantity">[], extras: QuoteExtraView[]) {
  const p = positionSums(positions);
  const net = extras.reduce((n, e) => n + BigInt(e.net), 0n);
  const vat = extras.reduce((n, e) => n + BigInt(e.vat), 0n);
  return {
    positions: p.net,
    extras: net.toString(),
    net: (BigInt(p.net) + net).toString(),
    vat: (BigInt(p.vat) + vat).toString(),
    gross: (BigInt(p.gross) + net + vat).toString(),
  };
}

/** The VAT of the quote's first position, for its extra items: its organization list's, else its product list's. */
async function quoteVat(tx: Tx, quoteId: string): Promise<number> {
  const [row] = await positionRows(tx, quoteId);
  if (!row) return 0;
  if (row.p.priceListVersionId) {
    const list = await orgPriceListVersion(tx, row.p.priceListVersionId);
    if (list) return list.vatBasisPoints;
  }
  const breakdown = row.p.breakdown as PriceBreakdown;
  const document = DraftDocumentSchema.parse(row.document);
  return document.priceLists.find((l) => l.id === breakdown.priceListId)?.vatBasisPoints ?? 0;
}

const MINOR = /^-?\d{1,12}$/;

/**
 * A quote issued before its positions existed (by code older than ADR 0021, after migration 0031) has no row in
 * `quote_positions`: its header is its position 1. Written once, before the first change to the quote.
 */
async function ensureFirstPosition(tx: Tx, q: typeof quotes.$inferSelect) {
  const [first] = await tx
    .select({ id: quotePositions.id })
    .from(quotePositions)
    .where(and(eq(quotePositions.quoteId, q.id), eq(quotePositions.number, 1)));
  if (first) return;
  await tx.insert(quotePositions).values({
    organizationId: q.organizationId,
    quoteId: q.id,
    number: 1,
    quantity: 1,
    configurationId: q.configurationId,
    productId: q.productId,
    modelVersionId: q.modelVersionId,
    documentSha256: q.documentSha256,
    title: q.title,
    selections: q.selections,
    evaluation: q.evaluation,
    breakdown: q.breakdown,
    priceDate: q.priceDate,
    gross: q.gross,
    currency: q.currency,
    priceListVersionId: q.priceListVersionId,
    createdBy: q.createdBy,
    createdAt: q.createdAt,
  });
}

/** A quote's positions; with none written yet, its header read as position 1 (see ensureFirstPosition). */
async function positionsOf(tx: Tx, q: typeof quotes.$inferSelect): Promise<QuotePositionView[]> {
  const rows = await positionRows(tx, q.id);
  if (rows.some((r) => r.p.number === 1)) return rows.map(positionView);
  const [r] = await tx
    .select({
      productName: products.name,
      versionNumber: modelVersions.number,
      document: modelVersions.document,
      configurationNumber: configurations.number,
      configurationCreatedAt: configurations.createdAt,
    })
    .from(quotes)
    .innerJoin(products, eq(products.id, quotes.productId))
    .innerJoin(modelVersions, eq(modelVersions.id, quotes.modelVersionId))
    .innerJoin(configurations, eq(configurations.id, quotes.configurationId))
    .where(eq(quotes.id, q.id));
  if (!r) return rows.map(positionView);
  const header = positionView({
    ...r,
    p: {
      id: q.id,
      organizationId: q.organizationId,
      quoteId: q.id,
      number: 1,
      quantity: 1,
      configurationId: q.configurationId,
      productId: q.productId,
      modelVersionId: q.modelVersionId,
      documentSha256: q.documentSha256,
      title: q.title,
      selections: q.selections,
      evaluation: q.evaluation,
      breakdown: q.breakdown,
      priceDate: q.priceDate,
      gross: q.gross,
      currency: q.currency,
      priceListVersionId: q.priceListVersionId,
      createdBy: q.createdBy,
      createdAt: q.createdAt,
    },
  });
  return [header, ...rows.map(positionView)];
}

export interface QuoteEditorView {
  id: string;
  code: string;
  /** Who it is for, as the configuration named it (G4's title). */
  title: string;
  status: QuoteStatus;
  customerName: string | null;
  createdAt: Date;
  expiresAt: Date | null;
  currency: string;
  positions: QuotePositionView[];
  extras: QuoteExtraView[];
  /** Positions' net, extras' net, then the quote's net, VAT and gross. */
  totals: { positions: string; extras: string; net: string; vat: string; gross: string };
}

export const quoteService = {
  /** Issues a quote from a saved configuration. Only a complete, valid configuration with a price. */
  async create(db: Db, ctx: ServiceContext, p: { configurationId: string; date: string; issuer: { name: string } }) {
    assertCan(ctx, "quote:create");
    if (!ISO_DATE.test(p.date)) throw new ServiceError("invalid", "date must be YYYY-MM-DD");
    const brand = await brandService.of(db, ctx.organizationId);
    const issuer: QuoteIssuer = brand.documents
      ? {
          name: p.issuer.name,
          brand: { primary: brand.primary, logo: brand.logoLight, hidePlatformName: brand.hidePlatformName },
        }
      : { name: p.issuer.name };
    return tenant(db, ctx, async (tx) => {
      const [c] = await tx.select().from(configurations).where(eq(configurations.id, p.configurationId));
      if (!c) throw new ServiceError("not_found", "configuration not found");
      const [v] = await tx.select().from(modelVersions).where(eq(modelVersions.id, c.modelVersionId));
      if (!v) throw new ServiceError("not_found", "version not found");
      const selections = c.selections as Selections;
      // The customer is an input of the price, like the date: the quote keeps it, so it can be recomputed (G7).
      const pricing = await orgPricing(tx, c.customerId);
      const result = runEngine(DraftDocumentSchema.parse(v.document), selections, p.date, c.customerId, pricing);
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
          issuer,
          title: c.name,
          selections,
          evaluation: result.evaluation,
          breakdown: result.price,
          priceDate: p.date,
          gross: result.price.gross,
          currency: result.price.currency,
          customerId: c.customerId,
          priceListVersionId: result.orgList ? pricing.versionIdOf(result.orgList) : null,
          createdBy: ctx.userId,
        })
        .returning();
      if (!row) throw new ServiceError("conflict", "quote not saved");
      // ADR 0021: the quote's own snapshot is its position 1.
      await tx.insert(quotePositions).values({
        organizationId: ctx.organizationId,
        quoteId: row.id,
        number: 1,
        quantity: 1,
        configurationId: row.configurationId,
        productId: row.productId,
        modelVersionId: row.modelVersionId,
        documentSha256: row.documentSha256,
        title: row.title,
        selections: row.selections,
        evaluation: row.evaluation,
        breakdown: row.breakdown,
        priceDate: row.priceDate,
        gross: row.gross,
        currency: row.currency,
        priceListVersionId: row.priceListVersionId,
        createdBy: ctx.userId,
      });
      const code = quoteCode(row.number, row.createdAt);
      await recordAudit(tx, ctx, {
        action: "quote.created",
        subject: { type: "quote", id: row.id, label: code },
        details: { gross: row.gross, currency: row.currency },
      });
      await emitEvent(tx, ctx.organizationId, "quote.created", await quoteEventData(tx, row.id, quoteCode));
      return { id: row.id, code };
    });
  },

  /** Wireframe G5: newest first, each with its status, its positions and when it last moved. */
  async list(db: Db, ctx: ServiceContext, now = new Date()) {
    assertCan(ctx, "quote:read");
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
          productKey: products.key,
          customerId: quotes.customerId,
          configurationNumber: configurations.number,
          configurationCreatedAt: configurations.createdAt,
        })
        .from(quotes)
        .innerJoin(products, eq(products.id, quotes.productId))
        .innerJoin(configurations, eq(configurations.id, quotes.configurationId))
        .orderBy(desc(quotes.number));
      const events = await tx
        .select({ quoteId: quoteEvents.quoteId, kind: quoteEvents.kind, at: quoteEvents.at })
        .from(quoteEvents)
        .orderBy(asc(quoteEvents.at));
      const totals = await positionTotals(tx);
      return rows.map((r) => {
        const own = events.filter((e) => e.quoteId === r.id);
        const state = quoteStatus(own, now);
        return {
          ...r,
          ...state,
          code: quoteCode(r.number, r.createdAt),
          configurationCode: configurationCode(r.configurationNumber, r.configurationCreatedAt),
          positions: totals.get(r.id)?.positions ?? 1,
          gross: totals.get(r.id)?.gross ?? r.gross,
          updatedAt: own.at(-1)?.at ?? r.createdAt,
          expiredAt: state.status === "expired" ? state.expiresAt : null,
        };
      });
    });
  },

  /** Records what happened to a quote: sent to the customer, then accepted or declined. Appended, never changed. */
  async record(db: Db, ctx: ServiceContext, quoteId: string, kind: QuoteEventKind) {
    assertCan(ctx, "quote:create");
    return tenant(db, ctx, async (tx) => {
      const [q] = await tx.select({ id: quotes.id }).from(quotes).where(eq(quotes.id, quoteId));
      if (!q) throw new ServiceError("not_found", "quote not found");
      const own = await tx
        .select({ kind: quoteEvents.kind, at: quoteEvents.at })
        .from(quoteEvents)
        .where(eq(quoteEvents.quoteId, quoteId))
        .orderBy(asc(quoteEvents.at));
      const { status } = quoteStatus(own, new Date());
      const allowed = kind === "sent" ? status === "draft" || status === "expired" : status === "sent";
      if (!allowed)
        throw new ServiceError(
          "conflict",
          `${/^[aeiou]/.test(status) ? "an" : "a"} ${status} quote cannot be ${kind}`,
          { status },
        );
      const [event] = await tx
        .insert(quoteEvents)
        .values({ organizationId: ctx.organizationId, quoteId, kind, by: ctx.userId })
        .returning();
      const [n] = await tx
        .select({ number: quotes.number, createdAt: quotes.createdAt })
        .from(quotes)
        .where(eq(quotes.id, quoteId));
      await recordAudit(tx, ctx, {
        action: "quote.status",
        subject: { type: "quote", id: quoteId, label: n ? quoteCode(n.number, n.createdAt) : null },
        details: { kind },
      });
      if (kind === "accepted")
        await emitEvent(tx, ctx.organizationId, "quote.accepted", {
          ...(await quoteEventData(tx, quoteId, quoteCode)),
          accepted_at: event?.at.toISOString(),
        });
      return event;
    });
  },

  async get(db: Db, ctx: ServiceContext, id: string): Promise<QuoteView> {
    assertCan(ctx, "quote:read");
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
      // The price list version it was issued with, and only that one: a later version never changes a quote.
      const list = q.priceListVersionId ? await orgPriceListVersion(tx, q.priceListVersionId) : null;
      const again = runEngine(
        document,
        selections,
        q.priceDate,
        q.customerId,
        list ? { lists: [list], assigned: list.id } : undefined,
      );
      // The stored version still hashes to what the quote recorded, and the engine agrees with the snapshot.
      // Every other position, run again the same way (ADR 0021).
      const positions = await positionsOf(tx, q);
      const extras = await extraRows(tx, q.id);
      const others = await Promise.all(
        positions
          .filter((x) => x.number > 1)
          .map(async (x) => {
            const [row] = await tx.select().from(quotePositions).where(eq(quotePositions.id, x.id));
            const [pv] = await tx
              .select()
              .from(modelVersions)
              .where(eq(modelVersions.id, row?.modelVersionId ?? ""));
            if (!row || !pv) return false;
            const own = row.priceListVersionId ? await orgPriceListVersion(tx, row.priceListVersionId) : null;
            const run = runEngine(
              DraftDocumentSchema.parse(pv.document),
              x.selections,
              row.priceDate,
              q.customerId,
              own ? { lists: [own], assigned: own.id } : undefined,
            );
            return (
              sha256(pv.document) === row.documentSha256 &&
              sha256(run.evaluation) === sha256(row.evaluation) &&
              sha256(run.price) === sha256(row.breakdown)
            );
          }),
      );
      const reproducible =
        sha256(v.document) === q.documentSha256 &&
        sha256(again.evaluation) === sha256(q.evaluation) &&
        sha256(again.price) === sha256(q.breakdown) &&
        others.every(Boolean);
      const events = await tx
        .select({ kind: quoteEvents.kind, by: quoteEvents.by, at: quoteEvents.at })
        .from(quoteEvents)
        .where(eq(quoteEvents.quoteId, q.id))
        .orderBy(asc(quoteEvents.at));
      const people = await tx
        .select({ id: schema.user.id, name: schema.user.name })
        .from(schema.member)
        .innerJoin(schema.user, eq(schema.member.userId, schema.user.id))
        .where(eq(schema.member.organizationId, ctx.organizationId));
      // A quote made or answered through the API (or MCP) names the key that did it, revoked or not.
      const keys = await tx.select({ id: schema.apiKeys.id, name: schema.apiKeys.name }).from(schema.apiKeys);
      const name = (id: string) => {
        const person = people.find((u) => u.id === id)?.name;
        if (person) return person;
        const key = keys.find((k) => k.id === id)?.name;
        return key ? `API · ${key}` : "—";
      };
      const { status, expiresAt } = quoteStatus(events, new Date());
      const [customer] = q.customerId
        ? await tx
            .select({
              name: schema.customers.name,
              vatNumber: schema.customers.vatNumber,
              taxCode: schema.customers.taxCode,
              email: schema.customers.email,
              address: schema.customers.address,
              postalCode: schema.customers.postalCode,
              city: schema.customers.city,
            })
            .from(schema.customers)
            .where(eq(schema.customers.id, q.customerId))
        : [];
      const vatBasisPoints = positions.length
        ? await quoteVat(tx, q.id)
        : (list?.vatBasisPoints ??
          document.priceLists.find((l) => l.id === (q.breakdown as PriceBreakdown).priceListId)?.vatBasisPoints ??
          0);
      return {
        id: q.id,
        code: quoteCode(q.number, q.createdAt),
        configurationId: q.configurationId,
        configurationCode: configurationCode(c.number, c.createdAt),
        title: q.title,
        issuer: q.issuer as QuoteIssuer,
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
        createdBy: name(q.createdBy),
        events: events.map((e) => ({ ...e, by: name(e.by) })),
        status,
        expiresAt,
        positions,
        extras,
        totals: positions.length
          ? quoteTotals(positions, extras)
          : {
              positions: (q.breakdown as PriceBreakdown).net,
              extras: "0",
              net: (q.breakdown as PriceBreakdown).net,
              vat: (q.breakdown as PriceBreakdown).vat,
              gross: q.gross,
            },
        vatBasisPoints,
        customer: customer ?? null,
      };
    });
  },
  /** Wireframe G13: the quote's positions, each frozen with its quantity, and the totals they make. */
  async editor(db: Db, ctx: ServiceContext, id: string): Promise<QuoteEditorView> {
    assertCan(ctx, "quote:create");
    return tenant(db, ctx, async (tx) => {
      const [q] = await tx.select().from(quotes).where(eq(quotes.id, id));
      if (!q) throw new ServiceError("not_found", "quote not found");
      const events = await tx
        .select({ kind: quoteEvents.kind, at: quoteEvents.at })
        .from(quoteEvents)
        .where(eq(quoteEvents.quoteId, id))
        .orderBy(asc(quoteEvents.at));
      const [customer] = q.customerId
        ? await tx.select({ name: customers.name }).from(customers).where(eq(customers.id, q.customerId))
        : [];
      const { status, expiresAt } = quoteStatus(events, new Date());
      const positions = await positionsOf(tx, q);
      const extras = await extraRows(tx, id);
      return {
        id: q.id,
        code: quoteCode(q.number, q.createdAt),
        title: q.title,
        status,
        customerName: customer?.name ?? null,
        createdAt: q.createdAt,
        expiresAt,
        currency: q.currency,
        positions,
        extras,
        totals: quoteTotals(positions, extras),
      };
    });
  },

  /**
   * G13's «Aggiungi posizione» and «Da codice»: freezes a saved configuration as the quote's next position, priced
   * on the quote's price date for the quote's customer. Only while the quote is a draft, only a valid priced
   * configuration, in the quote's currency.
   */
  async addPosition(db: Db, ctx: ServiceContext, quoteId: string, p: { configurationId: string; quantity?: number }) {
    assertCan(ctx, "quote:create");
    const quantity = p.quantity ?? 1;
    if (!QUANTITY(quantity)) throw new ServiceError("invalid", "quantity must be 1 to 9999");
    return tenant(db, ctx, async (tx) => {
      const q = await draftQuote(tx, quoteId);
      await ensureFirstPosition(tx, q);
      const [c] = await tx.select().from(configurations).where(eq(configurations.id, p.configurationId));
      if (!c) throw new ServiceError("not_found", "configuration not found");
      const [v] = await tx.select().from(modelVersions).where(eq(modelVersions.id, c.modelVersionId));
      if (!v) throw new ServiceError("not_found", "version not found");
      const selections = c.selections as Selections;
      const pricing = await orgPricing(tx, q.customerId);
      const result = runEngine(DraftDocumentSchema.parse(v.document), selections, q.priceDate, q.customerId, pricing);
      if (result.evaluation.status !== "valid" && result.evaluation.status !== "validWithWarnings")
        throw new ServiceError("invalid", `configuration is ${result.evaluation.status}`, {
          status: result.evaluation.status,
        });
      if (!result.price.ok) throw new ServiceError("invalid", result.price.reason, { status: "unpriced" });
      if (result.price.currency !== q.currency)
        throw new ServiceError("invalid", "the configuration is priced in another currency", { status: "currency" });
      await tx.execute(sql`select pg_advisory_xact_lock(hashtext('quote-positions:' || ${quoteId}))`);
      const [{ last } = { last: 0 }] = await tx
        .select({ last: max(quotePositions.number) })
        .from(quotePositions)
        .where(eq(quotePositions.quoteId, quoteId));
      const [row] = await tx
        .insert(quotePositions)
        .values({
          organizationId: ctx.organizationId,
          quoteId,
          number: (last ?? 0) + 1,
          quantity,
          configurationId: c.id,
          productId: c.productId,
          modelVersionId: v.id,
          documentSha256: v.documentSha256,
          title: c.name,
          selections,
          evaluation: result.evaluation,
          breakdown: result.price,
          priceDate: q.priceDate,
          gross: result.price.gross,
          currency: result.price.currency,
          priceListVersionId: result.orgList ? pricing.versionIdOf(result.orgList) : null,
          createdBy: ctx.userId,
        })
        .returning();
      if (!row) throw new ServiceError("conflict", "position not saved");
      await recordAudit(tx, ctx, {
        action: "quote.position_added",
        subject: { type: "quote", id: quoteId, label: quoteCode(q.number, q.createdAt) },
        details: { number: row.number, configurationId: c.id, quantity },
      });
      return { id: row.id, number: row.number };
    });
  },

  /** G13's quantity: changed while the quote is a draft. */
  async setQuantity(db: Db, ctx: ServiceContext, positionId: string, quantity: number) {
    assertCan(ctx, "quote:create");
    if (!QUANTITY(quantity)) throw new ServiceError("invalid", "quantity must be 1 to 9999");
    return tenant(db, ctx, async (tx) => {
      const [p] = await tx.select().from(quotePositions).where(eq(quotePositions.id, positionId));
      if (!p) throw new ServiceError("not_found", "position not found");
      const q = await draftQuote(tx, p.quoteId);
      await tx.update(quotePositions).set({ quantity }).where(eq(quotePositions.id, positionId));
      await recordAudit(tx, ctx, {
        action: "quote.position_changed",
        subject: { type: "quote", id: q.id, label: quoteCode(q.number, q.createdAt) },
        details: { number: p.number, from: p.quantity, quantity },
      });
      return { quoteId: q.id };
    });
  },

  /** G13's «Rimuovi»: a position leaves a draft quote. Position 1 is the quote itself and stays. */
  async removePosition(db: Db, ctx: ServiceContext, positionId: string) {
    assertCan(ctx, "quote:create");
    return tenant(db, ctx, async (tx) => {
      const [p] = await tx.select().from(quotePositions).where(eq(quotePositions.id, positionId));
      if (!p) throw new ServiceError("not_found", "position not found");
      if (p.number === 1) throw new ServiceError("invalid", "the first position is the quote itself");
      const q = await draftQuote(tx, p.quoteId);
      await tx.delete(quotePositions).where(and(eq(quotePositions.id, positionId), eq(quotePositions.quoteId, q.id)));
      await recordAudit(tx, ctx, {
        action: "quote.position_removed",
        subject: { type: "quote", id: q.id, label: quoteCode(q.number, q.createdAt) },
        details: { number: p.number, configurationId: p.configurationId },
      });
      return { quoteId: q.id };
    });
  },
  /**
   * G13's «Voce extra», a free line: a label, an amount of one in minor units (negative for a discount) and a
   * quantity, with the VAT of the quote's first position. Only while the quote is a draft.
   */
  async addExtra(
    db: Db,
    ctx: ServiceContext,
    quoteId: string,
    p: { label: string; detail?: string | null; amount: string; quantity?: number },
  ) {
    assertCan(ctx, "quote:create");
    const label = p.label.trim();
    const quantity = p.quantity ?? 1;
    if (!label || label.length > 200) throw new ServiceError("invalid", "label is required", { status: "label" });
    if (!MINOR.test(p.amount) || p.amount === "0" || p.amount === "-0")
      throw new ServiceError("invalid", "amount must be whole minor units", { status: "amount" });
    if (!QUANTITY(quantity)) throw new ServiceError("invalid", "quantity must be 1 to 9999", { status: "quantity" });
    return tenant(db, ctx, async (tx) => {
      const q = await draftQuote(tx, quoteId);
      await ensureFirstPosition(tx, q);
      const vatBasisPoints = await quoteVat(tx, quoteId);
      await tx.execute(sql`select pg_advisory_xact_lock(hashtext('quote-extras:' || ${quoteId}))`);
      const [{ last } = { last: 0 }] = await tx
        .select({ last: max(quoteExtras.number) })
        .from(quoteExtras)
        .where(eq(quoteExtras.quoteId, quoteId));
      const [row] = await tx
        .insert(quoteExtras)
        .values({
          organizationId: ctx.organizationId,
          quoteId,
          number: (last ?? 0) + 1,
          label,
          detail: p.detail?.trim() || null,
          quantity,
          amount: p.amount,
          vatBasisPoints,
          createdBy: ctx.userId,
        })
        .returning();
      if (!row) throw new ServiceError("conflict", "extra not saved");
      await recordAudit(tx, ctx, {
        action: "quote.extra_added",
        subject: { type: "quote", id: quoteId, label: quoteCode(q.number, q.createdAt) },
        details: { label, amount: p.amount, quantity },
      });
      return { id: row.id, number: row.number };
    });
  },

  /**
   * G13's «Voce extra» «Da tabella dati» (F5.2.5): a row of an organization data table with a money column (ADR 0023),
   * as an extra item: the row's words as its label, the money column as the amount of one, frozen today. A later change
   * of the table leaves the quote as it is.
   */
  async addExtraFromTable(
    db: Db,
    ctx: ServiceContext,
    quoteId: string,
    p: { tableId: string; key: (string | number)[]; quantity?: number; detail?: string | null },
  ) {
    assertCan(ctx, "quote:create");
    const table = await tenant(db, ctx, async (tx) => {
      const [t] = await tx.select().from(schema.dataTables).where(eq(schema.dataTables.id, p.tableId));
      return t;
    });
    if (!table) throw new ServiceError("not_found", "data table not found", { status: "table" });
    const money = table.columns.findIndex((c) => c.type === "amount" && !c.key);
    if (money < 0) throw new ServiceError("invalid", "the table has no amount column", { status: "table" });
    const keys = table.columns.flatMap((c, i) => (c.key ? [i] : []));
    const row = table.rows.find((r) => keys.length === p.key.length && keys.every((i, j) => r[i] === p.key[j]));
    if (!row) throw new ServiceError("not_found", "row not found", { status: "row" });
    const words = table.columns.flatMap((c, i) =>
      (c.key || c.type === "text") && row[i] !== null && row[i] !== "" ? [String(row[i])] : [],
    );
    const amount = Math.round(Number(row[money]) * 100);
    return this.addExtra(db, ctx, quoteId, {
      label: [table.label, ...words].join(" · ").slice(0, 200),
      detail: p.detail ?? null,
      amount: String(amount),
      quantity: p.quantity ?? 1,
    });
  },

  /** G13's «Rimuovi» on an extra item, while the quote is a draft. */
  async removeExtra(db: Db, ctx: ServiceContext, extraId: string) {
    assertCan(ctx, "quote:create");
    return tenant(db, ctx, async (tx) => {
      const [e] = await tx.select().from(quoteExtras).where(eq(quoteExtras.id, extraId));
      if (!e) throw new ServiceError("not_found", "extra not found");
      const q = await draftQuote(tx, e.quoteId);
      await tx.delete(quoteExtras).where(eq(quoteExtras.id, extraId));
      await recordAudit(tx, ctx, {
        action: "quote.extra_removed",
        subject: { type: "quote", id: q.id, label: quoteCode(q.number, q.createdAt) },
        details: { label: e.label },
      });
      return { quoteId: q.id };
    });
  },
};
