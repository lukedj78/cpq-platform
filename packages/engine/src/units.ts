/**
 * Units of measure for quantity attributes (roadmap F1.1.3): a fixed catalogue of physical units,
 * grouped by dimension, each an exact ratio of its dimension's base unit. No industry concept:
 * a pack says "mm" or "kW", never "window width".
 *
 * Conversion is pure and deterministic: value × num / den, in one order, so the same value and
 * units always give the same number. Units of different dimensions never convert.
 */

export type Dimension = "length" | "area" | "volume" | "mass" | "power" | "force" | "angle" | "time" | "count";

interface Unit {
  dimension: Dimension;
  /** The unit is num / den base units (mm, mm², mm³ = µl, g, W, N, degree, second, piece). */
  num: number;
  den: number;
}

const U = (dimension: Dimension, num: number, den = 1): Unit => ({ dimension, num, den });

export const UNITS: Readonly<Record<string, Unit>> = {
  mm: U("length", 1),
  cm: U("length", 10),
  m: U("length", 1000),
  in: U("length", 254, 10),
  ft: U("length", 3048, 10),
  mm2: U("area", 1),
  cm2: U("area", 100),
  m2: U("area", 1_000_000),
  ft2: U("area", 9_290_304, 100),
  mm3: U("volume", 1),
  cm3: U("volume", 1000),
  l: U("volume", 1_000_000),
  m3: U("volume", 1_000_000_000),
  g: U("mass", 1),
  kg: U("mass", 1000),
  t: U("mass", 1_000_000),
  lb: U("mass", 45_359_237, 100_000),
  W: U("power", 1),
  kW: U("power", 1000),
  N: U("force", 1),
  kN: U("force", 1000),
  deg: U("angle", 1),
  s: U("time", 1),
  min: U("time", 60),
  h: U("time", 3600),
  pcs: U("count", 1),
};

interface Resolved {
  /** "length", "mass/area", "currency:EUR"… */
  dimension: string;
  num: number;
  den: number;
}

const ISO_CURRENCY = /^[A-Z]{3}$/;

/**
 * A unit code: one from the catalogue, a ratio of two ("kg/m2", "W/m2"), or an ISO 4217 currency
 * code ("EUR"), which converts only to itself.
 */
function resolveUnit(u: string): Resolved | undefined {
  if (Object.hasOwn(UNITS, u)) return UNITS[u];
  if (ISO_CURRENCY.test(u)) return { dimension: `currency:${u}`, num: 1, den: 1 };
  const parts = u.split("/");
  if (parts.length !== 2) return undefined;
  const a = Object.hasOwn(UNITS, parts[0]!)
    ? UNITS[parts[0]!]
    : ISO_CURRENCY.test(parts[0]!)
      ? resolveUnit(parts[0]!)
      : undefined;
  const b = Object.hasOwn(UNITS, parts[1]!) ? UNITS[parts[1]!] : undefined;
  if (!a || !b) return undefined;
  return { dimension: `${a.dimension}/${b.dimension}`, num: a.num * b.den, den: a.den * b.num };
}

export const isUnit = (u: string): boolean => resolveUnit(u) !== undefined;

export const dimensionOf = (u: string): string | undefined => resolveUnit(u)?.dimension;

/** `value` in `from` expressed in `to`, or undefined when either unit is unknown or they measure different things. */
export function convertQuantity(value: number, from: string, to: string): number | undefined {
  const a = resolveUnit(from);
  const b = resolveUnit(to);
  if (!a || !b || a.dimension !== b.dimension) return undefined;
  if (from === to) return value;
  // value × (a.num / a.den) / (b.num / b.den) = value × a.num × b.den / (a.den × b.num)
  const x = (value * a.num * b.den) / (a.den * b.num);
  // Drop binary noise from exact decimal ratios (2.5 m → 2500 mm, not 2499.9999999999995).
  return Number(x.toPrecision(12));
}

/**
 * A value entered in `unit` for a quantity attribute, in the attribute's own unit: what the
 * selections must carry. Undefined when the attribute is not a quantity or the units do not convert.
 */
export function toAttributeUnit(
  attribute: { type: string; unit?: string },
  value: number,
  unit: string,
): number | undefined {
  if (attribute.type !== "quantity" || attribute.unit === undefined) return undefined;
  return convertQuantity(value, unit, attribute.unit);
}
