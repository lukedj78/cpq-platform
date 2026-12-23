/**
 * Customers (F5.3.1, boards G6, G7 and G17): the companies and people an organization quotes, with what it quoted
 * them. Anyone in the organization reads them; whoever makes quotes adds and edits them.
 */
import { type CustomerKind, type Db, schema, type Tx, withTenant } from "@cpq-platform/db";
import { and, asc, count, eq, isNotNull, max, sql } from "drizzle-orm";
import { recordAudit } from "./audit.ts";
import { assertCan, type ServiceContext, ServiceError } from "./context.ts";

const { customers, quotes, priceLists } = schema;

/** A customer's list must be one of the organization's (RLS hides the others). */
async function checkList(tx: Tx, id: string | null) {
  if (!id) return;
  const [l] = await tx.select({ id: priceLists.id }).from(priceLists).where(eq(priceLists.id, id));
  if (!l) throw new CustomerInputError("priceListId");
}

const tenant = <T>(db: Db, ctx: ServiceContext, fn: (tx: Tx) => Promise<T>) =>
  withTenant(db, { organizationId: ctx.organizationId, readOnly: ctx.readOnly === true }, fn);

/** What a person fills in (G17), and edits later (G7's Modifica). Empty strings mean "not given". */
export interface CustomerInput {
  kind: CustomerKind;
  name: string;
  vatNumber?: string | null;
  taxCode?: string | null;
  email?: string | null;
  phone?: string | null;
  address?: string | null;
  city?: string | null;
  postalCode?: string | null;
  sector?: string | null;
  /** Their own price list (G17's «Listino»); empty: the list for everyone. */
  priceListId?: string | null;
}

/** Which field is wrong, for the form to say it under that field (G17 Er). */
export type CustomerField = "name" | "vatNumber" | "taxCode" | "email" | "postalCode" | "priceListId";

export class CustomerInputError extends ServiceError {
  constructor(readonly field: CustomerField) {
    super("invalid", `customer ${field} is not valid`);
  }
}

export interface CustomerRow {
  id: string;
  kind: CustomerKind;
  name: string;
  vatNumber: string | null;
  taxCode: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  city: string | null;
  postalCode: string | null;
  sector: string | null;
  priceListId: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface CustomerListRow extends CustomerRow {
  /** Quotes issued to them, and their total in minor units (G6). */
  quotes: number;
  quoted: string;
  currency: string | null;
}

const blank = (v: string | null | undefined) => {
  const s = (v ?? "").trim();
  return s === "" ? null : s;
};

/**
 * A VAT number: an Italian one is 11 digits, with or without "IT" before them (G17 Er); another EU country's starts
 * with its two letters and carries 2 to 13 letters or digits. Spaces don't count.
 */
export function validVat(v: string) {
  const s = v.replace(/\s+/g, "").toUpperCase();
  if (/^(IT)?\d+$/.test(s)) return /^(IT)?\d{11}$/.test(s);
  return /^[A-Z]{2}[0-9A-Z]{2,13}$/.test(s);
}

/** An Italian tax code: 16 letters and digits, or 11 digits for a sole trader. */
export const validTaxCode = (v: string) => /^([A-Z0-9]{16}|\d{11})$/.test(v.replace(/\s+/g, "").toUpperCase());

const validEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);

/** The input cleaned and checked: the first wrong field throws, with its name. */
export function cleanCustomer(p: CustomerInput) {
  if (p.kind !== "company" && p.kind !== "person") throw new ServiceError("invalid", "kind must be company or person");
  const name = blank(p.name);
  if (!name || name.length > 200) throw new CustomerInputError("name");
  const company = p.kind === "company";
  const vatNumber = company ? (blank(p.vatNumber)?.replace(/\s+/g, "").toUpperCase() ?? null) : null;
  if (vatNumber && !validVat(vatNumber)) throw new CustomerInputError("vatNumber");
  const taxCode = blank(p.taxCode)?.replace(/\s+/g, "").toUpperCase() ?? null;
  if (taxCode && !validTaxCode(taxCode)) throw new CustomerInputError("taxCode");
  const email = blank(p.email);
  if (email && !validEmail(email)) throw new CustomerInputError("email");
  const postalCode = blank(p.postalCode);
  if (postalCode && !/^[0-9A-Za-z -]{3,10}$/.test(postalCode)) throw new CustomerInputError("postalCode");
  return {
    kind: p.kind,
    name,
    vatNumber,
    taxCode,
    email,
    phone: blank(p.phone),
    address: blank(p.address),
    city: blank(p.city),
    postalCode,
    sector: blank(p.sector),
    priceListId: blank(p.priceListId),
  };
}

const columns = {
  id: customers.id,
  kind: customers.kind,
  name: customers.name,
  vatNumber: customers.vatNumber,
  taxCode: customers.taxCode,
  email: customers.email,
  phone: customers.phone,
  address: customers.address,
  city: customers.city,
  postalCode: customers.postalCode,
  sector: customers.sector,
  priceListId: customers.priceListId,
  createdAt: customers.createdAt,
  updatedAt: customers.updatedAt,
};

export const customerService = {
  /** G6: every customer, by name, with how many quotes they had and their total. */
  async list(db: Db, ctx: ServiceContext): Promise<CustomerListRow[]> {
    return tenant(db, ctx, async (tx) => {
      const rows = await tx.select(columns).from(customers).orderBy(asc(customers.name));
      const totals = await tx
        .select({
          customerId: quotes.customerId,
          quotes: count(),
          // ADR 0021: a quote's total is its positions', each gross times its quantity.
          quoted: sql<string>`coalesce(sum((select coalesce(sum(p.gross::numeric * p.quantity), "quotes"."gross"::numeric) from quote_positions p where p.quote_id = "quotes"."id") + (select coalesce(sum(e.amount::numeric * e.quantity + round(e.amount::numeric * e.quantity * e.vat_basis_points / 10000)), 0) from quote_extras e where e.quote_id = "quotes"."id")), 0)::text`,
          currency: max(quotes.currency),
        })
        .from(quotes)
        // ADR 0022: each quote once, as its latest revision.
        .where(
          and(
            isNotNull(quotes.customerId),
            sql`not exists (select 1 from quotes later where later.number = "quotes"."number" and later.revision > "quotes"."revision")`,
          ),
        )
        .groupBy(quotes.customerId);
      const by = new Map(totals.map((t) => [t.customerId, t]));
      return rows.map((r) => {
        const t = by.get(r.id);
        return { ...r, quotes: t?.quotes ?? 0, quoted: t?.quoted ?? "0", currency: t?.currency ?? null };
      });
    });
  },

  /** G7: one customer. Their quotes come from the quotes' own list, with their status. */
  async get(db: Db, ctx: ServiceContext, id: string): Promise<CustomerRow> {
    return tenant(db, ctx, async (tx) => {
      const [row] = await tx.select(columns).from(customers).where(eq(customers.id, id));
      if (!row) throw new ServiceError("not_found", "customer not found");
      return row;
    });
  },

  /** G17: a new customer. */
  async create(db: Db, ctx: ServiceContext, p: CustomerInput): Promise<CustomerRow> {
    assertCan(ctx, "quote:create");
    const values = cleanCustomer(p);
    return tenant(db, ctx, async (tx) => {
      await checkList(tx, values.priceListId);
      const [row] = await tx
        .insert(customers)
        .values({ organizationId: ctx.organizationId, ...values, createdBy: ctx.userId })
        .returning(columns);
      if (!row) throw new ServiceError("invalid", "customer not created");
      await recordAudit(tx, ctx, {
        action: "customer.created",
        subject: { type: "customer", id: row.id, label: row.name },
      });
      return row;
    });
  },

  /**
   * The customer a website request comes from (G6: "Le richieste dal sito creano il cliente da sole"): the one with
   * the same email, else a new person. Inside the request's transaction, with no session behind it.
   */
  async fromRequest(
    tx: Tx,
    organizationId: string,
    p: { name: string; email: string; phone: string | null; postcode: string | null },
    author: string,
  ): Promise<string> {
    const [known] = await tx
      .select({ id: customers.id })
      .from(customers)
      .where(sql`lower(${customers.email}) = ${p.email.toLowerCase()}`)
      .orderBy(asc(customers.createdAt))
      .limit(1);
    if (known) return known.id;
    const [row] = await tx
      .insert(customers)
      .values({
        organizationId,
        kind: "person",
        name: p.name,
        email: p.email,
        phone: p.phone,
        postalCode: p.postcode,
        createdBy: author,
      })
      .returning({ id: customers.id });
    if (!row) throw new ServiceError("conflict", "customer not created");
    return row.id;
  },

  /** G7's Modifica: the same fields, all of them. */
  async update(db: Db, ctx: ServiceContext, id: string, p: CustomerInput): Promise<CustomerRow> {
    assertCan(ctx, "quote:create");
    const values = cleanCustomer(p);
    return tenant(db, ctx, async (tx) => {
      await checkList(tx, values.priceListId);
      const [row] = await tx
        .update(customers)
        .set({ ...values, updatedAt: new Date() })
        .where(eq(customers.id, id))
        .returning(columns);
      if (!row) throw new ServiceError("not_found", "customer not found");
      await recordAudit(tx, ctx, {
        action: "customer.updated",
        subject: { type: "customer", id: row.id, label: row.name },
      });
      return row;
    });
  },

  /** For the frame's counter (G6's sidebar). */
  async count(db: Db, ctx: ServiceContext) {
    return tenant(db, ctx, async (tx) => (await tx.select({ n: count() }).from(customers))[0]?.n ?? 0);
  },
};
