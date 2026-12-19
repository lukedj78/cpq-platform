/**
 * Domains and abstract values share one representation: a domain is the abstract value
 * of an attribute. Domains are immutable; narrowing replaces them.
 *
 * - B: boolean, T/F = "can be true" / "can be false"
 * - N: numeric interval [lo, hi]; int marks integer-valued
 * - E: enum, bitmask over the attribute's options
 * - M: multiEnum, bits that must / may be in the set
 * - S: string; v = null means "any string"
 */
export type B = { t: "b"; T: boolean; F: boolean };
export type N = { t: "n"; lo: number; hi: number; int: boolean };
export type En = { t: "e"; opts: readonly string[]; m: bigint };
export type M = { t: "m"; opts: readonly string[]; must: bigint; may: bigint };
export type S = { t: "s"; v: string | null };
export type AV = B | N | En | M | S;

export const BOTH: B = { t: "b", T: true, F: true };
export const TRUE: B = { t: "b", T: true, F: false };
export const FALSE: B = { t: "b", T: false, F: true };
export const NONE: B = { t: "b", T: false, F: false };
export const bool = (T: boolean, F: boolean): B => (T ? (F ? BOTH : TRUE) : F ? FALSE : NONE);

export const num = (lo: number, hi: number, int: boolean): N => ({ t: "n", lo, hi, int });
export const ANY_NUM: N = num(-Infinity, Infinity, false);

const EPS = 1e-9;
/** Round an interval inward to integers, tolerant to float noise (sound: never drops a true integer). */
export function intRound(lo: number, hi: number): [number, number] {
  return [Math.ceil(lo - EPS), Math.floor(hi + EPS)];
}

export function isEmpty(d: AV): boolean {
  switch (d.t) {
    case "b":
      return !d.T && !d.F;
    case "n":
      return d.lo > d.hi;
    case "e":
      return d.m === 0n;
    case "m":
      return (d.must & ~d.may) !== 0n;
    case "s":
      return false;
  }
}

export function popcount(x: bigint): number {
  let c = 0;
  while (x) {
    x &= x - 1n;
    c++;
  }
  return c;
}

export function bitsOf(x: bigint): number[] {
  const out: number[] = [];
  let i = 0;
  while (x) {
    if (x & 1n) out.push(i);
    x >>= 1n;
    i++;
  }
  return out;
}

export const fullMask = (n: number): bigint => (1n << BigInt(n)) - 1n;

/** Union (hull) of two abstract values of the same kind. */
export function hull(a: AV, b: AV): AV {
  if (a.t === "b" && b.t === "b") return bool(a.T || b.T, a.F || b.F);
  if (a.t === "n" && b.t === "n") {
    if (a.lo > a.hi) return b;
    if (b.lo > b.hi) return a;
    return num(Math.min(a.lo, b.lo), Math.max(a.hi, b.hi), a.int && b.int);
  }
  if (a.t === "e" && b.t === "e") return { t: "e", opts: a.opts, m: a.m | b.m };
  if (a.t === "m" && b.t === "m") return { t: "m", opts: a.opts, must: a.must & b.must, may: a.may | b.may };
  if (a.t === "s" && b.t === "s") return a.v !== null && a.v === b.v ? a : { t: "s", v: null };
  throw new Error(`hull of ${a.t} and ${b.t}`);
}

export function sameDomain(a: AV, b: AV): boolean {
  if (a === b) return true;
  switch (a.t) {
    case "b":
      return b.t === "b" && a.T === b.T && a.F === b.F;
    case "n":
      return b.t === "n" && a.lo === b.lo && a.hi === b.hi;
    case "e":
      return b.t === "e" && a.m === b.m;
    case "m":
      return b.t === "m" && a.must === b.must && a.may === b.may;
    case "s":
      return b.t === "s" && a.v === b.v;
  }
}

/** Is the domain reduced to a single value? */
export function isSingleton(d: AV): boolean {
  switch (d.t) {
    case "b":
      return d.T !== d.F;
    case "n":
      return d.lo === d.hi;
    case "e":
      return d.m !== 0n && (d.m & (d.m - 1n)) === 0n;
    case "m":
      return d.must === d.may;
    case "s":
      return d.v !== null;
  }
}

export function singletonValue(d: AV): boolean | number | string | string[] | undefined {
  if (!isSingleton(d)) return undefined;
  switch (d.t) {
    case "b":
      return d.T;
    case "n":
      return d.lo;
    case "e":
      return d.opts[bitsOf(d.m)[0]!];
    case "m":
      return bitsOf(d.must).map((i) => d.opts[i]!);
    case "s":
      return d.v ?? undefined;
  }
}
