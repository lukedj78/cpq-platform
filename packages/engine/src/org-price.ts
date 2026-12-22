/**
 * Organization price lists (ADR 0020, boards D30, D31): the terms a product's price is sold at, kept outside the
 * model version. The product's own list says how a configuration is priced; this one adds a percentage, may convert
 * to another currency at a fixed rate, and sets rounding and VAT. Pure: the service picks the published versions
 * and passes them, with the date and the customer, as it passes the selections.
 */
import { z } from "zod";
import type { CompiledModel } from "./compile.ts";
import { type PriceBreakdown, type PriceContext, type PriceLine, type PriceResult, price, roundDiv } from "./price.ts";
import type { Selections } from "./schema.ts";

export const OrgPriceListSchema = z.object({
  schemaVersion: z.literal(1),
  id: z.string().min(1),
  version: z.number().int().positive(),
  name: z.string().min(1),
  currency: z.string().length(3),
  /** On the product's price: −3500 is 35% off, 0 leaves it as it is. */
  basisPoints: z.number().int().min(-10000).max(100000),
  /** A fixed exchange rate from the product's currency: amount × numerator / denominator (0,94 = 94/100). */
  rate: z
    .object({
      from: z.string().length(3),
      numerator: z.number().int().positive(),
      denominator: z.number().int().positive(),
    })
    .optional(),
  rounding: z.enum(["halfUp", "halfEven"]),
  vatBasisPoints: z.number().int().min(0).max(10000),
  /** `everyone`: any customer without a list of their own; `assigned`: only the customers given this list (G7). */
  audience: z.enum(["everyone", "assigned"]),
  validFrom: z.string().optional(), // ISO date, inclusive
  validTo: z.string().optional(), // ISO date, inclusive
});

export type OrgPriceList = z.infer<typeof OrgPriceListSchema>;

/** The breakdown an organization list has applied to: it names the list and version, for the quote to keep. */
export type OrgPricedBreakdown = PriceBreakdown & { orgPriceListId: string; orgPriceListVersion: number };

/**
 * The list that applies on `date`: the customer's own list (`assigned`, its id) when one of its versions is valid
 * that day, else one for everyone; among those the one valid from the latest day, then the highest version, then
 * the id. Undefined when none applies: the product's own price stands.
 */
export function selectOrgPriceList(
  lists: unknown[],
  ctx: { date: string; assigned?: string | null },
): OrgPriceList | undefined {
  const parsed = lists.map((l) => OrgPriceListSchema.parse(l));
  const valid = parsed.filter(
    (l) => (l.validFrom === undefined || l.validFrom <= ctx.date) && (l.validTo === undefined || ctx.date <= l.validTo),
  );
  const own = valid.filter((l) => ctx.assigned != null && l.id === ctx.assigned);
  const ok = own.length ? own : valid.filter((l) => l.audience === "everyone");
  ok.sort(
    (a, b) =>
      (b.validFrom ?? "").localeCompare(a.validFrom ?? "") ||
      b.version - a.version ||
      (a.id < b.id ? -1 : a.id > b.id ? 1 : 0),
  );
  return ok[0];
}

/**
 * The product's price at the list's terms. Each line is converted at the fixed rate and rounded once; the list's
 * percentage is one more line on their sum (its detail reads "<bp> bp of <base>", as a product's own percent line);
 * the quantity and its tier discount stay the product's; VAT is the list's.
 */
export function applyOrgPriceList(priced: PriceResult, list: unknown): PriceResult {
  if (!priced.ok) return priced;
  const l = OrgPriceListSchema.parse(list);
  const from = l.rate ? l.rate.from : l.currency;
  if (priced.currency !== from)
    return { ok: false, reason: `price list ${l.id} prices from ${from}, the product is in ${priced.currency}` };
  const num = BigInt(l.rate?.numerator ?? 1);
  const den = BigInt(l.rate?.denominator ?? 1);
  const convert = (minor: string) => roundDiv(BigInt(minor) * num, den, l.rounding);
  const lines: PriceLine[] = priced.lines.map((line) => ({ ...line, amount: convert(line.amount).toString() }));
  let unit = lines.reduce((n, line) => n + BigInt(line.amount), 0n);
  if (l.basisPoints !== 0) {
    const amount = roundDiv(unit * BigInt(l.basisPoints), 10000n, l.rounding);
    lines.push({ id: l.id, label: l.name, amount: amount.toString(), detail: `${l.basisPoints} bp of ${unit}` });
    unit += amount;
  }
  const lineTotal = unit * BigInt(priced.quantity);
  // The tier discount keeps the product's share of the line total, at the list's terms.
  const tierDiscount =
    BigInt(priced.lineTotal) === 0n
      ? 0n
      : roundDiv(lineTotal * BigInt(priced.tierDiscount), BigInt(priced.lineTotal), l.rounding);
  const net = lineTotal + tierDiscount;
  const vat = roundDiv(net * BigInt(l.vatBasisPoints), 10000n, l.rounding);
  const result: OrgPricedBreakdown = {
    ...priced,
    currency: l.currency,
    lines,
    unitNet: unit.toString(),
    lineTotal: lineTotal.toString(),
    tierDiscount: tierDiscount.toString(),
    net: net.toString(),
    vat: vat.toString(),
    gross: (net + vat).toString(),
    orgPriceListId: l.id,
    orgPriceListVersion: l.version,
  };
  return result;
}

/** The product's price at the terms of `list`, the one `selectOrgPriceList` picked; with none, the product's own. */
export function priceWithOrgList(
  cm: CompiledModel,
  lists: unknown[],
  selections: Selections,
  ctx: PriceContext,
  list: OrgPriceList | null | undefined,
): PriceResult {
  const own = price(cm, lists, selections, ctx);
  return list ? applyOrgPriceList(own, list) : own;
}
