/**
 * Declarative metamodel (master prompt §5.1): JSON with schemaVersion, validated by Zod,
 * independent from any database. Spike subset: Product, Module, Attribute, Option,
 * Constraint, Rule, Formula, PriceList, PriceRule, visual description.
 */
import { z } from "zod";
import type { Expr } from "./ast.ts";

const id = z.string().regex(/^[a-z][a-z0-9_]*$/, "ids are snake_case");

/**
 * The expression schema with a given rule for `ref` ids. Models use snake_case attribute and formula
 * ids; a part library (scene.ts) also refers to `self.<param>`, `<node>.<param>` and its own vars.
 */
export function exprSchema(ref: z.ZodString): z.ZodType<Expr> {
  const X: z.ZodType<Expr> = z.lazy(() =>
    z.discriminatedUnion("k", [
      z.object({ k: z.literal("lit"), v: z.union([z.boolean(), z.number(), z.string()]) }),
      z.object({ k: z.literal("ref"), id: ref }),
      z.object({ k: z.literal("not"), a: X }),
      z.object({ k: z.literal("and"), xs: z.array(X).min(1) }),
      z.object({ k: z.literal("or"), xs: z.array(X).min(1) }),
      z.object({ k: z.literal("implies"), a: X, b: X }),
      z.object({ k: z.literal("cmp"), op: z.enum(["==", "!=", "<", "<=", ">", ">="]), a: X, b: X }),
      z.object({ k: z.literal("in"), a: X, vs: z.array(z.string()).min(1) }),
      z.object({ k: z.literal("has"), a: X, v: z.string() }),
      z.object({ k: z.literal("sum"), a: X, w: z.record(z.string(), z.number()).optional() }),
      z.object({ k: z.literal("arith"), op: z.enum(["+", "-", "*", "/"]), a: X, b: X }),
      z.object({
        k: z.literal("fn"),
        f: z.enum(["min", "max", "ceil", "floor", "abs", "round", "ceilTo", "floorTo", "clamp"]),
        xs: z.array(X).min(1),
      }),
      z.object({ k: z.literal("if"), c: X, t: X, e: X }),
      z.object({ k: z.literal("lookup"), table: id, column: id, keys: z.array(X).min(1) }),
    ]),
  ) as z.ZodType<Expr>;
  return X;
}

export const ExprSchema: z.ZodType<Expr> = exprSchema(id);

const label = z.string().optional();

/**
 * A choice of an enum: what the configurator shows, and one line about it (board G2: "4 posts, nothing fixed to a wall").
 * `swatch` is the sample of a colour choice, `group` the heading the choice is listed under: both are only shown.
 */
const Option = z.object({
  id,
  label,
  description: z.string().optional(),
  swatch: z
    .string()
    .regex(/^#[0-9A-Fa-f]{6}$/, "colours are #RRGGBB")
    .optional(),
  group: z.string().optional(),
});

const AttributeBase = {
  id,
  label,
  module: id.optional(),
  /** Required attributes must be resolved for the configuration to be complete. Default true. */
  required: z.boolean().optional(),
};

export const AttributeSchema = z.discriminatedUnion("type", [
  z.object({ ...AttributeBase, type: z.literal("boolean"), default: z.boolean().optional() }),
  z.object({
    ...AttributeBase,
    type: z.literal("integer"),
    min: z.number().int(),
    max: z.number().int(),
    default: z.number().int().optional(),
  }),
  z.object({
    ...AttributeBase,
    type: z.literal("decimal"),
    min: z.number(),
    max: z.number(),
    default: z.number().optional(),
  }),
  z.object({
    ...AttributeBase,
    type: z.literal("quantity"),
    unit: z.string(),
    min: z.number(),
    max: z.number(),
    integer: z.boolean().optional(),
    default: z.number().optional(),
  }),
  z.object({
    ...AttributeBase,
    type: z.literal("enum"),
    options: z.array(Option).min(1),
    default: z.string().optional(),
  }),
  z.object({
    ...AttributeBase,
    type: z.literal("multiEnum"),
    options: z.array(Option).min(1),
    default: z.array(z.string()).optional(),
  }),
  z.object({ ...AttributeBase, type: z.literal("string"), default: z.string().optional() }),
]);

export const ModuleSchema = z.object({
  id,
  label,
  /** Boolean attribute that switches an optional module on and off. Absent = always active. */
  toggle: id.optional(),
});

/**
 * Words the model writes for people (roadmap F1.6.2): one text, or one per language keyed by its code
 * ({ it: "...", en: "..." }). The first language listed is the model's own: it answers when the one asked is missing.
 */
export const LocalizedTextSchema = z.union([
  z.string(),
  z
    .record(z.string().regex(/^[a-z]{2}(-[A-Z]{2})?$/), z.string())
    .refine((o) => Object.keys(o).length > 0, "at least one language"),
]);
export type LocalizedText = z.infer<typeof LocalizedTextSchema>;

/** Writes `value` as the text in `locale`, keeping the other languages a localized text already has. */
export function withTextIn(text: LocalizedText | undefined, locale: string, value: string): LocalizedText {
  return text === undefined || typeof text === "string" ? value : { ...text, [locale]: value };
}

/** The text in `locale` ("it", "en-GB" falls back to "en"), else in the model's own language. */
export function textIn(text: LocalizedText, locale?: string): string;
export function textIn(text: LocalizedText | undefined, locale?: string): string | undefined;
export function textIn(text: LocalizedText | undefined, locale?: string): string | undefined {
  if (text === undefined || typeof text === "string") return text;
  if (locale) {
    const hit = text[locale] ?? text[locale.split("-")[0] ?? ""];
    if (hit !== undefined) return hit;
  }
  return Object.values(text)[0];
}

export const ConstraintSchema = z.object({
  id,
  /** What a modeler calls it. The engine never reads it. */
  label,
  module: id.optional(),
  severity: z.enum(["hard", "soft"]),
  expr: ExprSchema,
  message: LocalizedTextSchema,
});

export const RuleActionSchema = z.discriminatedUnion("do", [
  z.object({ do: z.literal("require"), attr: id, values: z.array(z.union([z.string(), z.boolean()])).min(1) }),
  z.object({ do: z.literal("exclude"), attr: id, values: z.array(z.union([z.string(), z.boolean()])).min(1) }),
  z.object({ do: z.literal("setDefault"), attr: id, value: z.union([z.string(), z.number(), z.boolean()]) }),
  z.object({ do: z.literal("hide"), attr: id }),
]);

export const RuleSchema = z.object({
  id,
  /** What a modeler calls it. The engine never reads it. */
  label,
  module: id.optional(),
  priority: z.number().int().default(0),
  when: ExprSchema,
  actions: z.array(RuleActionSchema).min(1),
  message: LocalizedTextSchema.optional(),
});

/**
 * Reference data table (roadmap F1.1.9): rows of numbers looked up by key, read by Rule,
 * Constraint, formula and price expressions through `lookup`. Pure data, no industry concept:
 * a price grid by width and height, a motor's maximum load, a glass's thermal value.
 *
 * Key columns match in order. `exact`: the row whose key equals the value (an enum option id,
 * or a number). `upTo`: the row with the smallest breakpoint ≥ the value, the usual step grid
 * ("up to 1000 mm"). A configuration that matches no row has no value: any constraint that
 * reads it fails, so a table also lists which combinations exist.
 */
export const DataTableSchema = z.object({
  id,
  label,
  keys: z.array(z.object({ id, label, match: z.enum(["exact", "upTo"]) })).min(1),
  columns: z.array(z.object({ id, label, unit: z.string().optional() })).min(1),
  rows: z.array(z.object({ keys: z.array(z.union([z.string(), z.number()])), values: z.array(z.number()) })),
});

export const FormulaSchema = z.object({ id, label, expr: ExprSchema, unit: z.string().optional() });

const minor = z.union([z.string().regex(/^-?\d+$/), z.number().int()]); // integer minor units, never floats

export const PriceRuleSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("fixed"), id, label: z.string(), when: ExprSchema.optional(), amount: minor }),
  z.object({
    type: z.literal("perUnit"),
    id,
    label: z.string(),
    when: ExprSchema.optional(),
    /** Integer-valued expression (e.g. area in mm²); billed as amount × qty / divisor. */
    quantity: ExprSchema,
    divisor: minor,
    amount: minor,
    minimumQuantity: z.number().int().optional(),
  }),
  z.object({
    type: z.literal("percent"),
    id,
    label: z.string(),
    when: ExprSchema.optional(),
    basisPoints: z.number().int(),
  }),
]);

export const PriceListSchema = z.object({
  schemaVersion: z.literal(1),
  id,
  version: z.number().int(),
  productId: id,
  currency: z.string().length(3),
  rounding: z.enum(["halfUp", "halfEven"]),
  vatBasisPoints: z.number().int(),
  customerId: z.string().optional(),
  validFrom: z.string().optional(), // ISO date, inclusive
  validTo: z.string().optional(), // ISO date, inclusive
  /** The amounts are only examples (a pack's, say), to be replaced with real ones. Never read by the price. */
  sample: z.boolean().optional(),
  /** Attribute holding the ordered quantity; tier discounts apply to the line total. */
  quantityAttr: id.optional(),
  tiers: z.array(z.object({ minQuantity: z.number().int(), basisPoints: z.number().int() })).optional(),
  rules: z.array(PriceRuleSchema),
});

export const VisualNodeSchema = z.object({
  id,
  part: z.string(),
  when: ExprSchema.optional(),
  params: z.record(z.string(), ExprSchema),
  /** Optional repetition: emits `count` instances with `i` exposed as param index. */
  repeat: ExprSchema.optional(),
});

/** How the configuration is drawn: parts whose presence and measures are expressions (see visual.ts). */
export const VisualSchema = z.object({ kind: z.string(), units: z.literal("mm"), nodes: z.array(VisualNodeSchema) });

const DrawingPointSchema = z.object({ x: ExprSchema, y: ExprSchema });
/** Where a shape goes in its view: its corner nearest the origin on a point, or a place of the view's own sheet. */
export const DrawingPlaceSchema = z.discriminatedUnion("k", [
  z.object({ k: z.literal("point"), x: ExprSchema, y: ExprSchema }),
  /** One in each corner, inside the edges. */
  z.object({ k: z.literal("corners") }),
  /** Halfway along a side, inside the edge. */
  z.object({ k: z.literal("mid"), side: z.enum(["top", "bottom", "left", "right"]) }),
  z.object({ k: z.literal("center") }),
]);
export const DRAWING_TONES = ["solid", "muted", "accent", "dashed"] as const;
const drawn = {
  when: ExprSchema.optional(),
  /** Outlined when left out. */
  tone: z.enum(DRAWING_TONES).optional(),
  label: z.string().min(1).max(120).optional(),
  /** The same shape again every so many millimetres: `count` times, or as long as it stays in the view. */
  repeat: z.object({ count: ExprSchema.optional(), every: ExprSchema, along: z.enum(["x", "y"]) }).optional(),
};
export const DrawingItemSchema = z.discriminatedUnion("k", [
  z.object({ k: z.literal("rect"), w: ExprSchema, h: ExprSchema, at: DrawingPlaceSchema.optional(), ...drawn }),
  z.object({ k: z.literal("circle"), d: ExprSchema, at: DrawingPlaceSchema.optional(), ...drawn }),
  z.object({ k: z.literal("line"), from: DrawingPointSchema, to: DrawingPointSchema, ...drawn }),
  z.object({ k: z.literal("text"), text: z.string().min(1).max(120), at: DrawingPointSchema, ...drawn }),
  /** A quote outside the drawing, from the view's origin or from `at`: across under it, down beside it. */
  z.object({
    k: z.literal("dimension"),
    w: ExprSchema.optional(),
    h: ExprSchema.optional(),
    at: DrawingPointSchema.optional(),
    when: ExprSchema.optional(),
  }),
]);

/**
 * The product's technical drawing (F3.8.1): for each view a sheet as wide and high as the product, and what is on it,
 * every place and measure an expression over the configuration. Millimetres, from the top left corner. Data only and
 * the same for any sector: what a rectangle stands for is the modeler's business. See drawing.ts.
 */
export const DrawingSchema = z.object({
  views: z
    .array(
      z.object({
        kind: z.enum(["plan", "elevation"]),
        w: ExprSchema,
        h: ExprSchema,
        /** 1:n, for paper. */
        scale: z.number().int().min(1).max(1000).optional(),
        items: z.array(DrawingItemSchema).max(200),
      }),
    )
    .min(1)
    .refine((vs) => new Set(vs.map((v) => v.kind)).size === vs.length, "a drawing has each view once"),
});
export type DrawingSpec = z.infer<typeof DrawingSchema>;
export type DrawingViewSpec = DrawingSpec["views"][number];
export type DrawingItem = z.infer<typeof DrawingItemSchema>;
export type DrawingPlace = z.infer<typeof DrawingPlaceSchema>;

export const ProductModelSchema = z.object({
  schemaVersion: z.literal(1),
  id,
  version: z.number().int(),
  label: z.string(),
  modules: z.array(ModuleSchema).default([]),
  attributes: z.array(AttributeSchema).min(1),
  formulas: z.array(FormulaSchema).default([]),
  constraints: z.array(ConstraintSchema).default([]),
  rules: z.array(RuleSchema).default([]),
  tables: z.array(DataTableSchema).default([]),
  visual: VisualSchema.optional(),
  drawing: DrawingSchema.optional(),
});

export type ProductModel = z.infer<typeof ProductModelSchema>;
export type ProductModelInput = z.input<typeof ProductModelSchema>;
export type Attribute = z.infer<typeof AttributeSchema>;
export type Constraint = z.infer<typeof ConstraintSchema>;
export type Rule = z.infer<typeof RuleSchema>;
export type RuleAction = z.infer<typeof RuleActionSchema>;
export type DataTable = z.infer<typeof DataTableSchema>;
export type PriceList = z.infer<typeof PriceListSchema>;
export type PriceRule = z.infer<typeof PriceRuleSchema>;

export type SelectionValue = boolean | number | string | string[];
export type Selections = Record<string, SelectionValue>;
