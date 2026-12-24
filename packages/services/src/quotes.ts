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
import { capabilityService } from "./capabilities.ts";
import { configurationCode, runEngine } from "./configurations.ts";
import { assertCan, type ServiceContext, ServiceError } from "./context.ts";
import { sha256 } from "./models.ts";
import { organizationSettingsService } from "./organization-settings.ts";
import { personLabel } from "./people.ts";
import { orgPriceListVersion, orgPricing } from "./price-lists.ts";
import { emitEvent, quoteEventData } from "./webhooks.ts";

const { configurations, customers, modelVersions, products, quoteEvents, quoteExtras, quotePositions, quotes } = schema;

const tenant = <T>(db: Db, ctx: ServiceContext, fn: (tx: Tx) => Promise<T>) =>
  withTenant(db, { organizationId: ctx.organizationId, readOnly: ctx.readOnly === true }, fn);

/** The code people read, as the boards write it (G4, G5): PR-2026-0412, the year it was issued and its number. */
export const quoteCode = (n: number, createdAt: Date) =>
  `PR-${createdAt.getUTCFullYear()}-${String(n).padStart(4, "0")}`;

/** How long a sent quote holds, in days: past it, a quote nobody answered has expired. */
/** When the quote was first issued: its revision 1 (ADR 0022). Its year is the one in the code, in every revision. */
async function issuedAt(tx: Tx, q: { number: number; revision: number; createdAt: Date }) {
  if (q.revision === 1) return q.createdAt;
  const [first] = await tx
    .select({ at: quotes.createdAt })
    .from(quotes)
    .where(and(eq(quotes.number, q.number), eq(quotes.revision, 1)));
  return first?.at ?? q.createdAt;
}
const codeOf = async (tx: Tx, q: { number: number; revision: number; createdAt: Date }) =>
  quoteCode(q.number, await issuedAt(tx, q));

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
  /** Its VAT number, when it had set one (C9). */
  vatNumber?: string;
  brand?: { primary: string | null; logo: string | null; hidePlatformName: boolean };
}

export interface QuoteView {
  id: string;
  code: string;
  /** The customer's email, when the quote has a customer with one (G15's «A»). */
  customerEmail: string | null;
  /** ADR 0022: which revision this row is, and whether a later one exists. */
  revision: number;
  latest: boolean;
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
  revision: number;
  latest: boolean;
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

/** One revision of a quote (G16): the row it is, who made it, what changed and its total. */
export interface QuoteRevisionView {
  id: string;
  revision: number;
  createdAt: Date;
  createdBy: string;
  note: string | null;
  gross: string;
  currency: string;
  /** Its own status; «superseded» once a later revision was sent (ADR 0022). */
  status: QuoteStatus | "superseded";
  /** Its positions by number: product, model version and amount, to compare two revisions. */
  positions: { number: number; title: string; productName: string; versionNumber: number; amount: string }[];
}

export interface QuoteRevisionsView {
  id: string;
  code: string;
  /** The latest revision's status, as the quote's. */
  status: QuoteStatus;
  /** Newest first. */
  revisions: QuoteRevisionView[];
}

/** Whether a later revision of the quote exists (ADR 0022). */
async function isLatest(tx: Tx, q: { number: number; revision: number }) {
  const [{ last } = { last: 0 }] = await tx
    .select({ last: max(quotes.revision) })
    .from(quotes)
    .where(eq(quotes.number, q.number));
  return (last ?? 0) <= q.revision;
}

/** A quote's positions as rows to insert again (ADR 0022), its header as position 1 when none was written. */
async function positionValues(tx: Tx, q: typeof quotes.$inferSelect) {
  const rows = await tx
    .select()
    .from(quotePositions)
    .where(eq(quotePositions.quoteId, q.id))
    .orderBy(asc(quotePositions.number));
  const out = rows.map(({ id: _id, createdAt: _at, ...r }) => r);
  if (rows.some((r) => r.number === 1)) return out;
  return [
    {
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
    },
    ...out,
  ];
}

export const quoteService = {
  /** Issues a quote from a saved configuration. Only a complete, valid configuration with a price. */
  async create(db: Db, ctx: ServiceContext, p: { configurationId: string; date: string; issuer: { name: string } }) {
    assertCan(ctx, "quote:create");
    if (!ISO_DATE.test(p.date)) throw new ServiceError("invalid", "date must be YYYY-MM-DD");
    // CPQ switched off for the organization by the platform (F2.10): configurations still save, quotes don't.
    await capabilityService.require(db, ctx.organizationId, "cpq");
    const brand = await brandService.of(db, ctx.organizationId);
    const vatNumber = await organizationSettingsService.vatNumber(db, ctx.organizationId);
    const issuer: QuoteIssuer = {
      name: p.issuer.name,
      ...(vatNumber ? { vatNumber } : {}),
      ...(brand.documents
        ? { brand: { primary: brand.primary, logo: brand.logoLight, hidePlatformName: brand.hidePlatformName } }
        : {}),
    };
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
          revision: quotes.revision,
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
        .orderBy(desc(quotes.number), desc(quotes.revision));
      // ADR 0022: one row per quote, its latest revision, with the code of its first issue.
      const first = new Map<number, Date>();
      for (const r of rows) if (r.revision === 1) first.set(r.number, r.createdAt);
      const latest = rows.filter((r, i) => rows[i - 1]?.number !== r.number);
      const events = await tx
        .select({ quoteId: quoteEvents.quoteId, kind: quoteEvents.kind, at: quoteEvents.at })
        .from(quoteEvents)
        .orderBy(asc(quoteEvents.at));
      const totals = await positionTotals(tx);
      return latest.map((r) => {
        const own = events.filter((e) => e.quoteId === r.id);
        const state = quoteStatus(own, now);
        return {
          ...r,
          ...state,
          code: quoteCode(r.number, first.get(r.number) ?? r.createdAt),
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
        .select({ number: quotes.number, revision: quotes.revision, createdAt: quotes.createdAt })
        .from(quotes)
        .where(eq(quotes.id, quoteId));
      await recordAudit(tx, ctx, {
        action: "quote.status",
        subject: { type: "quote", id: quoteId, label: n ? await codeOf(tx, n) : null },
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
        .select({ id: schema.user.id, name: personLabel })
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
        customerEmail: customer?.email ?? null,
        id: q.id,
        code: await codeOf(tx, q),
        revision: q.revision,
        latest: await isLatest(tx, q),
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
        code: await codeOf(tx, q),
        revision: q.revision,
        latest: await isLatest(tx, q),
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
        subject: { type: "quote", id: quoteId, label: await codeOf(tx, q) },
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
        subject: { type: "quote", id: q.id, label: await codeOf(tx, q) },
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
        subject: { type: "quote", id: q.id, label: await codeOf(tx, q) },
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
        subject: { type: "quote", id: quoteId, label: await codeOf(tx, q) },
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
        subject: { type: "quote", id: q.id, label: await codeOf(tx, q) },
        details: { label: e.label },
      });
      return { quoteId: q.id };
    });
  },

  /**
   * A new revision of a sent quote (ADR 0022, G16): a draft with the same number, customer, positions and extras.
   * `recalculate` runs the engine again on each position's same selections, with its product's latest version, at
   * `date` and with the customer's current price list; otherwise the positions are copied as they were frozen.
   */
  async revise(db: Db, ctx: ServiceContext, quoteId: string, p: { recalculate: boolean; date: string; note?: string }) {
    assertCan(ctx, "quote:create");
    if (!ISO_DATE.test(p.date)) throw new ServiceError("invalid", "date must be YYYY-MM-DD");
    const note = p.note?.trim() || null;
    if (note && note.length > 300) throw new ServiceError("invalid", "note too long", { status: "note" });
    return tenant(db, ctx, async (tx) => {
      const [q] = await tx.select().from(quotes).where(eq(quotes.id, quoteId));
      if (!q) throw new ServiceError("not_found", "quote not found");
      await tx.execute(
        sql`select pg_advisory_xact_lock(hashtext('quote-revisions:' || current_setting('app.organization', true) || ':' || ${q.number}::text))`,
      );
      const [{ last } = { last: 0 }] = await tx
        .select({ last: max(quotes.revision) })
        .from(quotes)
        .where(eq(quotes.number, q.number));
      if (last !== q.revision)
        throw new ServiceError("conflict", "only the latest revision can be revised", { status: "superseded" });
      const events = await tx
        .select({ kind: quoteEvents.kind, at: quoteEvents.at })
        .from(quoteEvents)
        .where(eq(quoteEvents.quoteId, q.id))
        .orderBy(asc(quoteEvents.at));
      const { status } = quoteStatus(events, new Date());
      if (status === "draft" || status === "accepted")
        throw new ServiceError("conflict", `a ${status} quote is not revised`, { status });

      const old = await positionValues(tx, q);
      const pricing = await orgPricing(tx, q.customerId);
      const next = [];
      for (const r of old) {
        if (!p.recalculate) {
          next.push(r);
          continue;
        }
        const [v] = await tx
          .select()
          .from(modelVersions)
          .where(eq(modelVersions.productId, r.productId))
          .orderBy(desc(modelVersions.number))
          .limit(1);
        if (!v) throw new ServiceError("not_found", "version not found");
        const result = runEngine(
          DraftDocumentSchema.parse(v.document),
          r.selections as Selections,
          p.date,
          q.customerId,
          pricing,
        );
        const fail = (reason: string) =>
          new ServiceError("invalid", `position ${r.number}: ${reason} on v${v.number}`, {
            status: "position",
            position: r.number,
            version: v.number,
          });
        if (result.evaluation.status !== "valid" && result.evaluation.status !== "validWithWarnings")
          throw fail(result.evaluation.status);
        if (!result.price.ok) throw fail("unpriced");
        if (result.price.currency !== q.currency) throw fail("currency");
        next.push({
          ...r,
          modelVersionId: v.id,
          documentSha256: v.documentSha256,
          evaluation: result.evaluation,
          breakdown: result.price,
          priceDate: p.date,
          gross: result.price.gross,
          currency: result.price.currency,
          priceListVersionId: result.orgList ? pricing.versionIdOf(result.orgList) : null,
        });
      }
      const head = next[0];
      if (!head) throw new ServiceError("conflict", "quote without positions");
      const [row] = await tx
        .insert(quotes)
        .values({
          organizationId: ctx.organizationId,
          number: q.number,
          revision: q.revision + 1,
          revisionNote: note,
          configurationId: head.configurationId,
          productId: head.productId,
          modelVersionId: head.modelVersionId,
          documentSha256: head.documentSha256,
          issuer: q.issuer,
          title: q.title,
          selections: head.selections,
          evaluation: head.evaluation,
          breakdown: head.breakdown,
          priceDate: head.priceDate,
          gross: head.gross,
          currency: head.currency,
          customerId: q.customerId,
          priceListVersionId: head.priceListVersionId,
          createdBy: ctx.userId,
          // The application's clock, as the date it prices on.
          createdAt: new Date(),
        })
        .returning();
      if (!row) throw new ServiceError("conflict", "revision not saved");
      await tx
        .insert(quotePositions)
        .values(
          next.map((r) => ({ ...r, organizationId: ctx.organizationId, quoteId: row.id, createdBy: ctx.userId })),
        );
      const extras = await tx
        .select()
        .from(quoteExtras)
        .where(eq(quoteExtras.quoteId, q.id))
        .orderBy(asc(quoteExtras.number));
      if (extras.length) {
        // Recalculated, the extra items take the VAT of the new first position, as when they are added.
        const vat = p.recalculate ? await quoteVat(tx, row.id) : null;
        await tx.insert(quoteExtras).values(
          extras.map(({ id: _id, createdAt: _at, ...e }) => ({
            ...e,
            quoteId: row.id,
            vatBasisPoints: vat ?? e.vatBasisPoints,
            createdBy: ctx.userId,
          })),
        );
      }
      await recordAudit(tx, ctx, {
        action: "quote.revised",
        subject: { type: "quote", id: row.id, label: await codeOf(tx, row) },
        details: { revision: row.revision, from: q.id, recalculate: p.recalculate },
      });
      return { id: row.id, revision: row.revision };
    });
  },

  /** G16: every revision of the quote, newest first, each with its author, note, total and positions. */
  async revisions(db: Db, ctx: ServiceContext, quoteId: string): Promise<QuoteRevisionsView> {
    assertCan(ctx, "quote:read");
    return tenant(db, ctx, async (tx) => {
      const [q] = await tx.select().from(quotes).where(eq(quotes.id, quoteId));
      if (!q) throw new ServiceError("not_found", "quote not found");
      const rows = await tx.select().from(quotes).where(eq(quotes.number, q.number)).orderBy(desc(quotes.revision));
      const people = await tx
        .select({ id: schema.user.id, name: personLabel })
        .from(schema.member)
        .innerJoin(schema.user, eq(schema.member.userId, schema.user.id))
        .where(eq(schema.member.organizationId, ctx.organizationId));
      const name = (userId: string) => people.find((u) => u.id === userId)?.name ?? "—";
      const now = new Date();
      let laterSent = false;
      const revisions: QuoteRevisionView[] = [];
      const statuses: QuoteStatus[] = [];
      for (const r of rows) {
        const events = await tx
          .select({ kind: quoteEvents.kind, at: quoteEvents.at })
          .from(quoteEvents)
          .where(eq(quoteEvents.quoteId, r.id))
          .orderBy(asc(quoteEvents.at));
        const own = quoteStatus(events, now).status;
        statuses.push(own);
        const positions = await positionsOf(tx, r);
        const extras = await extraRows(tx, r.id);
        revisions.push({
          id: r.id,
          revision: r.revision,
          createdAt: r.createdAt,
          createdBy: name(r.createdBy),
          note: r.revisionNote,
          gross: quoteTotals(positions, extras).gross,
          currency: r.currency,
          status: laterSent ? "superseded" : own,
          positions: positions.map((x) => ({
            number: x.number,
            title: x.title,
            productName: x.productName,
            versionNumber: x.versionNumber,
            amount: x.amount,
          })),
        });
        if (events.length) laterSent = true;
      }
      const latest = rows[0] ?? q;
      return { id: latest.id, code: await codeOf(tx, latest), status: statuses[0] ?? "draft", revisions };
    });
  },
};
