/**
 * Pricing (master prompt §5.4, ADR 0007): money is bigint minor units, never floating point.
 * Each line is computed as an exact rational and rounded once, with the price list's mode.
 */
import type { CompiledModel } from "./compile.ts";
import { evaluate, resolve } from "./engine.ts";
import { evalAV, evalB } from "./eval.ts";
import { compileExpr } from "./expr-compile.ts";
import { type PriceList, PriceListSchema, type Selections } from "./schema.ts";

export interface PriceContext {
  /** ISO date (YYYY-MM-DD); passed in, the engine never reads the clock. */
  date: string;
  customerId?: string;
}

export interface PriceLine {
  id: string;
  label: string;
  amount: string; // minor units
  /** The line's working: "<billed> × <amount> / <divisor>" or "<basis points> bp of <base>". The app reads it back in words (F5.1.7). */
  detail?: string;
}

export interface PriceBreakdown {
  ok: true;
  modelId: string;
  modelVersion: number;
  priceListId: string;
  priceListVersion: number;
  currency: string;
  lines: PriceLine[];
  unitNet: string;
  quantity: number;
  lineTotal: string;
  tierDiscount: string;
  net: string;
  vat: string;
  gross: string;
}

export type PriceResult = PriceBreakdown | { ok: false; reason: string };

export function roundDiv(n: bigint, d: bigint, mode: "halfUp" | "halfEven"): bigint {
  if (d < 0n) {
    n = -n;
    d = -d;
  }
  const neg = n < 0n;
  const a = neg ? -n : n;
  let q = a / d;
  const r = a % d;
  const twice = 2n * r;
  if (twice > d || (twice === d && (mode === "halfUp" || q % 2n === 1n))) q += 1n;
  return neg ? -q : q;
}

const big = (x: string | number) => BigInt(x);

/**
 * The net a gross was made from, at the VAT rate and rounding that made it: `net + roundDiv(net × rate)` grows with
 * the net, so at most one net gives this gross. Null when none does (another rate made it).
 */
export function netOfGross(gross: bigint, vatBasisPoints: number, rounding: "halfUp" | "halfEven"): bigint | null {
  const rate = BigInt(vatBasisPoints);
  const near = roundDiv(gross * 10000n, 10000n + rate, rounding);
  for (const net of [near, near - 1n, near + 1n])
    if (net + roundDiv(net * rate, 10000n, rounding) === gross) return net;
  return null;
}

export function selectPriceList(
  cm: { model: { id: string } },
  lists: unknown[],
  ctx: PriceContext,
): PriceList | undefined {
  const parsed = lists.map((l) => PriceListSchema.parse(l));
  const ok = parsed.filter(
    (l) =>
      l.productId === cm.model.id &&
      (l.validFrom === undefined || l.validFrom <= ctx.date) &&
      (l.validTo === undefined || ctx.date <= l.validTo) &&
      (l.customerId === undefined || l.customerId === ctx.customerId),
  );
  ok.sort(
    (a, b) =>
      Number(b.customerId !== undefined) - Number(a.customerId !== undefined) ||
      b.version - a.version ||
      (a.id < b.id ? -1 : a.id > b.id ? 1 : 0),
  );
  return ok[0];
}

export function price(cm: CompiledModel, lists: unknown[], selections: Selections, ctx: PriceContext): PriceResult {
  const ev = evaluate(cm, selections);
  if (ev.status === "invalid" || ev.status === "incomplete")
    return { ok: false, reason: `configuration is ${ev.status}` };
  const pl = selectPriceList(cm, lists, ctx);
  if (!pl) return { ok: false, reason: "no price list valid for this product, date and customer" };
  const res = resolve(cm, selections);
  const env = res.env;
  const lines: PriceLine[] = [];
  let base = 0n;
  /** Whether a line's condition holds; undefined while a choice it reads is still open. */
  const cond = (w: unknown, where: string): boolean | undefined => {
    if (w === undefined) return true;
    const c = compileExpr(cm, w, where);
    const v = evalB(c, env, cm);
    return v.T && v.F ? undefined : v.T;
  };
  for (const r of pl.rules) {
    if (r.type === "percent") continue;
    const applies = cond(r.when, r.id);
    if (applies === undefined) return { ok: false, reason: `the condition of ${r.id} is not determined` };
    if (!applies) continue;
    if (r.type === "fixed") {
      lines.push({ id: r.id, label: r.label, amount: big(r.amount).toString() });
      base += big(r.amount);
    } else {
      const q = evalAV(compileExpr(cm, r.quantity, r.id), env, cm);
      if (q.t !== "n" || q.lo !== q.hi || !Number.isInteger(q.lo))
        return { ok: false, reason: `quantity of ${r.id} is not a determined integer` };
      const billed = BigInt(Math.max(q.lo, r.minimumQuantity ?? 0));
      const amt = roundDiv(big(r.amount) * billed, big(r.divisor), pl.rounding);
      lines.push({
        id: r.id,
        label: r.label,
        amount: amt.toString(),
        detail: `${billed} × ${r.amount} / ${r.divisor}`,
      });
      base += amt;
    }
  }
  // Percent surcharges/discounts apply to the sum of fixed and per-unit lines (no compounding).
  let unit = base;
  for (const r of pl.rules) {
    if (r.type !== "percent") continue;
    const applies = cond(r.when, r.id);
    if (applies === undefined) return { ok: false, reason: `the condition of ${r.id} is not determined` };
    if (!applies) continue;
    const amt = roundDiv(base * BigInt(r.basisPoints), 10000n, pl.rounding);
    lines.push({ id: r.id, label: r.label, amount: amt.toString(), detail: `${r.basisPoints} bp of ${base}` });
    unit += amt;
  }
  let quantity = 1;
  if (pl.quantityAttr) {
    const i = cm.attrIndex.get(pl.quantityAttr);
    const d = i === undefined ? undefined : env[i];
    if (d?.t !== "n" || d.lo !== d.hi) return { ok: false, reason: "quantity is not set" };
    quantity = d.lo;
  }
  const lineTotal = unit * BigInt(quantity);
  const tier = [...(pl.tiers ?? [])]
    .sort((a, b) => b.minQuantity - a.minQuantity)
    .find((t) => quantity >= t.minQuantity);
  const tierDiscount = tier ? -roundDiv(lineTotal * BigInt(tier.basisPoints), 10000n, pl.rounding) : 0n;
  const net = lineTotal + tierDiscount;
  const vat = roundDiv(net * BigInt(pl.vatBasisPoints), 10000n, pl.rounding);
  return {
    ok: true,
    modelId: cm.model.id,
    modelVersion: cm.model.version,
    priceListId: pl.id,
    priceListVersion: pl.version,
    currency: pl.currency,
    lines,
    unitNet: unit.toString(),
    quantity,
    lineTotal: lineTotal.toString(),
    tierDiscount: tierDiscount.toString(),
    net: net.toString(),
    vat: vat.toString(),
    gross: (net + vat).toString(),
  };
}
