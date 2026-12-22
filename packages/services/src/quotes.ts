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
import { asc, desc, eq, max, sql } from "drizzle-orm";
import { recordAudit } from "./audit.ts";
import { brandService } from "./brand.ts";
import { configurationCode, runEngine } from "./configurations.ts";
import { assertCan, type ServiceContext, ServiceError } from "./context.ts";
import { sha256 } from "./models.ts";
import { orgPriceListVersion, orgPricing } from "./price-lists.ts";
import { emitEvent, quoteEventData } from "./webhooks.ts";

const { configurations, modelVersions, products, quoteEvents, quotes } = schema;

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
      return rows.map((r) => {
        const own = events.filter((e) => e.quoteId === r.id);
        const state = quoteStatus(own, now);
        return {
          ...r,
          ...state,
          code: quoteCode(r.number, r.createdAt),
          configurationCode: configurationCode(r.configurationNumber, r.configurationCreatedAt),
          // One configuration per quote for now; the board's quotes hold several.
          positions: 1,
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
      if (!allowed) throw new ServiceError("conflict", `a ${status} quote cannot be ${kind}`, { status });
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
      const reproducible =
        sha256(v.document) === q.documentSha256 &&
        sha256(again.evaluation) === sha256(q.evaluation) &&
        sha256(again.price) === sha256(q.breakdown);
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
      const name = (userId: string) => people.find((u) => u.id === userId)?.name ?? "—";
      const { status, expiresAt } = quoteStatus(events, new Date());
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
      };
    });
  },
};
