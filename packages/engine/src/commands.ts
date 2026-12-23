/**
 * Model editing commands (ADR 0004, roadmap F1.8): the only way a draft changes, whether the
 * change comes from the studio UI, from eve or from MCP. Commands are typed, pure and
 * replayable: a draft is its base document plus the ordered list of commands applied to it,
 * so undo is "replay without the last one".
 *
 * Commands check structure only (an id exists, an id is free). Meaning (references,
 * conflicts, cycles, dead options) is the engine's job: see checkDraft().
 */

import { z } from "zod";
import { compile, validateModel } from "./engine.ts";
import {
  AttributeSchema,
  ConstraintSchema,
  DataTableSchema,
  DrawingSchema,
  FormulaSchema,
  ModuleSchema,
  PriceListSchema,
  PriceRuleSchema,
  ProductModelSchema,
  RuleSchema,
  VisualSchema,
} from "./schema.ts";
import { migrateModel, SchemaVersionError } from "./schema-migrations.ts";

const id = z.string().regex(/^[a-z][a-z0-9_]*$/, "ids are snake_case");
const OptionSchema = z.object({ id, label: z.string().optional(), description: z.string().optional() });

/** A draft document: a product model that may still be incomplete, plus its price lists. */
export const DraftDocumentSchema = z.object({
  model: ProductModelSchema.extend({ attributes: z.array(AttributeSchema) }),
  priceLists: z.array(PriceListSchema).default([]),
});
export type DraftDocument = z.infer<typeof DraftDocumentSchema>;

export const ModelCommandSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("product.rename"), label: z.string().min(1) }),
  z.object({ type: z.literal("module.add"), module: ModuleSchema }),
  z.object({ type: z.literal("module.update"), module: ModuleSchema }),
  z.object({ type: z.literal("module.remove"), id }),
  /** Puts modules and attributes in this order (the configurator's steps and fields follow it); others stay after. */
  z.object({
    type: z.literal("model.reorder"),
    modules: z.array(id).optional(),
    attributes: z.array(id).optional(),
  }),
  z.object({ type: z.literal("attribute.add"), attribute: AttributeSchema }),
  z.object({ type: z.literal("attribute.update"), attribute: AttributeSchema }),
  z.object({ type: z.literal("attribute.remove"), id }),
  z.object({ type: z.literal("option.add"), attribute: id, option: OptionSchema }),
  z.object({ type: z.literal("option.remove"), attribute: id, id }),
  z.object({ type: z.literal("constraint.add"), constraint: ConstraintSchema }),
  z.object({ type: z.literal("constraint.update"), constraint: ConstraintSchema }),
  z.object({ type: z.literal("constraint.remove"), id }),
  z.object({ type: z.literal("rule.add"), rule: RuleSchema }),
  z.object({ type: z.literal("rule.update"), rule: RuleSchema }),
  z.object({ type: z.literal("rule.remove"), id }),
  z.object({ type: z.literal("formula.add"), formula: FormulaSchema }),
  z.object({ type: z.literal("formula.update"), formula: FormulaSchema }),
  z.object({ type: z.literal("formula.remove"), id }),
  z.object({ type: z.literal("table.add"), table: DataTableSchema }),
  z.object({ type: z.literal("table.update"), table: DataTableSchema }),
  z.object({ type: z.literal("table.remove"), id }),
  z.object({ type: z.literal("priceList.add"), priceList: PriceListSchema }),
  z.object({ type: z.literal("priceList.update"), priceList: PriceListSchema }),
  z.object({ type: z.literal("priceList.remove"), id }),
  z.object({ type: z.literal("priceRule.add"), priceList: id, rule: PriceRuleSchema }),
  z.object({ type: z.literal("priceRule.update"), priceList: id, rule: PriceRuleSchema }),
  z.object({ type: z.literal("priceRule.remove"), priceList: id, id }),
  /** Sets (or, with null, takes away) how the configuration is drawn. */
  z.object({ type: z.literal("visual.set"), visual: VisualSchema.nullable() }),
  /** Sets (or, with null, takes away) the technical drawing's schema. */
  z.object({ type: z.literal("drawing.set"), drawing: DrawingSchema.nullable() }),
]);
export type ModelCommand = z.infer<typeof ModelCommandSchema>;
export type ModelCommandInput = z.input<typeof ModelCommandSchema>;

export type CommandResult =
  { ok: true; document: DraftDocument } | { ok: false; code: CommandErrorCode; message: string };
export type CommandErrorCode = "not_found" | "duplicate_id" | "invalid_command";

class CommandError extends Error {
  constructor(
    readonly code: CommandErrorCode,
    message: string,
  ) {
    super(message);
  }
}

function add<T extends { id: string }>(xs: readonly T[], x: T, kind: string): T[] {
  if (xs.some((y) => y.id === x.id)) throw new CommandError("duplicate_id", `${kind} "${x.id}" already exists`);
  return [...xs, x];
}
function update<T extends { id: string }>(xs: readonly T[], x: T, kind: string): T[] {
  const i = xs.findIndex((y) => y.id === x.id);
  if (i < 0) throw new CommandError("not_found", `${kind} "${x.id}" does not exist`);
  return xs.map((y, j) => (j === i ? x : y));
}
function remove<T extends { id: string }>(xs: readonly T[], xid: string, kind: string): T[] {
  if (!xs.some((y) => y.id === xid)) throw new CommandError("not_found", `${kind} "${xid}" does not exist`);
  return xs.filter((y) => y.id !== xid);
}

/** Attributes and formulas share one reference namespace (compile.ts), so a new id must be free in both. */
function assertFreeRef(doc: DraftDocument, rid: string) {
  if (doc.model.attributes.some((a) => a.id === rid) || doc.model.formulas.some((f) => f.id === rid))
    throw new CommandError("duplicate_id", `"${rid}" is already an attribute or a formula`);
}

function applyUnchecked(doc: DraftDocument, cmd: ModelCommand): DraftDocument {
  const m = doc.model;
  const withModel = (patch: Partial<DraftDocument["model"]>): DraftDocument => ({ ...doc, model: { ...m, ...patch } });
  switch (cmd.type) {
    case "product.rename":
      return withModel({ label: cmd.label });
    case "module.add":
      return withModel({ modules: add(m.modules, cmd.module, "module") });
    case "module.update":
      return withModel({ modules: update(m.modules, cmd.module, "module") });
    case "module.remove":
      return withModel({ modules: remove(m.modules, cmd.id, "module") });
    case "model.reorder":
      return withModel({
        modules: cmd.modules ? reorder(m.modules, cmd.modules) : m.modules,
        attributes: cmd.attributes ? reorder(m.attributes, cmd.attributes) : m.attributes,
      });
    case "attribute.add":
      assertFreeRef(doc, cmd.attribute.id);
      return withModel({ attributes: add(m.attributes, cmd.attribute, "attribute") });
    case "attribute.update":
      return withModel({ attributes: update(m.attributes, cmd.attribute, "attribute") });
    case "attribute.remove":
      return withModel({ attributes: remove(m.attributes, cmd.id, "attribute") });
    case "option.add":
    case "option.remove": {
      const a = m.attributes.find((x) => x.id === cmd.attribute);
      if (!a) throw new CommandError("not_found", `attribute "${cmd.attribute}" does not exist`);
      if (a.type !== "enum" && a.type !== "multiEnum")
        throw new CommandError("invalid_command", `attribute "${a.id}" has no options`);
      const options =
        cmd.type === "option.add" ? add(a.options, cmd.option, "option") : remove(a.options, cmd.id, "option");
      if (options.length === 0)
        throw new CommandError("invalid_command", `attribute "${a.id}" needs at least one option`);
      return withModel({ attributes: update(m.attributes, { ...a, options }, "attribute") });
    }
    case "constraint.add":
      return withModel({ constraints: add(m.constraints, cmd.constraint, "constraint") });
    case "constraint.update":
      return withModel({ constraints: update(m.constraints, cmd.constraint, "constraint") });
    case "constraint.remove":
      return withModel({ constraints: remove(m.constraints, cmd.id, "constraint") });
    case "rule.add":
      return withModel({ rules: add(m.rules, cmd.rule, "rule") });
    case "rule.update":
      return withModel({ rules: update(m.rules, cmd.rule, "rule") });
    case "rule.remove":
      return withModel({ rules: remove(m.rules, cmd.id, "rule") });
    case "formula.add":
      assertFreeRef(doc, cmd.formula.id);
      return withModel({ formulas: add(m.formulas, cmd.formula, "formula") });
    case "formula.update":
      return withModel({ formulas: update(m.formulas, cmd.formula, "formula") });
    case "formula.remove":
      return withModel({ formulas: remove(m.formulas, cmd.id, "formula") });
    case "table.add":
      return withModel({ tables: add(m.tables ?? [], cmd.table, "table") });
    case "table.update":
      return withModel({ tables: update(m.tables ?? [], cmd.table, "table") });
    case "table.remove":
      return withModel({ tables: remove(m.tables ?? [], cmd.id, "table") });
    case "priceList.add":
      return { ...doc, priceLists: add(doc.priceLists, cmd.priceList, "price list") };
    case "priceList.update":
      return { ...doc, priceLists: update(doc.priceLists, cmd.priceList, "price list") };
    case "priceList.remove":
      return { ...doc, priceLists: remove(doc.priceLists, cmd.id, "price list") };
    case "visual.set":
      return withModel({ visual: cmd.visual ?? undefined });
    case "drawing.set":
      return withModel({ drawing: cmd.drawing ?? undefined });
    case "priceRule.add":
    case "priceRule.update":
    case "priceRule.remove": {
      const pl = doc.priceLists.find((x) => x.id === cmd.priceList);
      if (!pl) throw new CommandError("not_found", `price list "${cmd.priceList}" does not exist`);
      const rules =
        cmd.type === "priceRule.add"
          ? add(pl.rules, cmd.rule, "price rule")
          : cmd.type === "priceRule.update"
            ? update(pl.rules, cmd.rule, "price rule")
            : remove(pl.rules, cmd.id, "price rule");
      return { ...doc, priceLists: update(doc.priceLists, { ...pl, rules }, "price list") };
    }
  }
}

/** Applies one command. Never throws on a bad command: the caller (UI, eve, MCP) gets a typed refusal. */
export function applyCommand(doc: DraftDocument, input: unknown): CommandResult {
  try {
    const parsed = ModelCommandSchema.safeParse(input);
    if (!parsed.success) return { ok: false, code: "invalid_command", message: z.prettifyError(parsed.error) };
    return { ok: true, document: applyUnchecked(doc, parsed.data) };
  } catch (e) {
    // An expression nested thousands of levels deep runs out of stack while it is read.
    if (e instanceof RangeError)
      return { ok: false, code: "invalid_command", message: "the command is nested too deep" };
    if (e instanceof CommandError) return { ok: false, code: e.code, message: e.message };
    throw e;
  }
}

/** Replays a command log on a base document; stops at the first refused command. */
export function replay(
  base: DraftDocument,
  commands: readonly unknown[],
): { ok: true; document: DraftDocument } | { ok: false; index: number; code: CommandErrorCode; message: string } {
  let doc = base;
  for (const [index, c] of commands.entries()) {
    const r = applyCommand(doc, c);
    if (!r.ok) return { ...r, index };
    doc = r.document;
  }
  return { ok: true, document: doc };
}

export interface DraftDiagnostic {
  level: "error" | "warning";
  code: string;
  message: string;
  where?: string;
  /** The other elements it is about: the Rule on the other side of a conflict, the formulas of a cycle. */
  related?: string[];
  /** What the message names that is no element: the id nobody has any more, the options never selectable. */
  names?: string[];
}

/**
 * The engine's verdict on a draft (Fetta A step 3): schema, references, conflicts, cycles,
 * dead options, price lists that do not belong to the product. Publishable only when no error.
 */
export function checkDraft(doc: DraftDocument): { publishable: boolean; diagnostics: DraftDiagnostic[] } {
  const diagnostics: DraftDiagnostic[] = [];
  let migrated: unknown;
  try {
    migrated = migrateModel(doc.model).model;
  } catch (error) {
    if (!(error instanceof SchemaVersionError)) throw error;
    return {
      publishable: false,
      diagnostics: [{ level: "error", code: "schema", message: error.message, where: "schemaVersion" }],
    };
  }
  const parsed = ProductModelSchema.safeParse(migrated);
  if (!parsed.success) {
    for (const issue of parsed.error.issues)
      diagnostics.push({ level: "error", code: "schema", message: issue.message, where: issue.path.join(".") });
  } else {
    const v = validateModel(compile(parsed.data));
    diagnostics.push(...v.diagnostics);
  }
  for (const pl of doc.priceLists) {
    if (pl.productId !== doc.model.id)
      diagnostics.push({
        level: "error",
        code: "price_list_product",
        message: `price list "${pl.id}" belongs to "${pl.productId}", not to "${doc.model.id}"`,
        where: pl.id,
      });
  }
  return { publishable: !diagnostics.some((d) => d.level === "error"), diagnostics };
}

/** An empty draft for a new product. */
/**
 * The commands that rebuild `doc` from emptyDraft(doc.model.id, …): how a model that arrives
 * whole (an Industry Pack, an import) enters a draft through the same single door (ADR 0004),
 * so its history shows every piece, the drawing last.
 */
export function commandsFor(doc: DraftDocument): ModelCommand[] {
  const m = doc.model;
  return [
    { type: "product.rename", label: m.label },
    ...m.modules.map((module) => ({ type: "module.add" as const, module })),
    ...m.attributes.map((attribute) => ({ type: "attribute.add" as const, attribute })),
    ...(m.tables ?? []).map((table) => ({ type: "table.add" as const, table })),
    ...m.formulas.map((formula) => ({ type: "formula.add" as const, formula })),
    ...m.constraints.map((constraint) => ({ type: "constraint.add" as const, constraint })),
    ...m.rules.map((rule) => ({ type: "rule.add" as const, rule })),
    ...(m.visual ? [{ type: "visual.set" as const, visual: m.visual }] : []),
    ...(m.drawing ? [{ type: "drawing.set" as const, drawing: m.drawing }] : []),
    ...doc.priceLists.map((priceList) => ({ type: "priceList.add" as const, priceList })),
  ];
}

export function emptyDraft(productId: string, label: string): DraftDocument {
  return {
    model: {
      schemaVersion: 1,
      id: productId,
      version: 1,
      label,
      modules: [],
      attributes: [],
      formulas: [],
      constraints: [],
      rules: [],
      tables: [],
    },
    priceLists: [],
  };
}

/** The items in the order of `ids`; those not named keep their own order, after them. Nothing is added or lost. */
function reorder<T extends { id: string }>(items: T[], ids: string[]): T[] {
  const at = new Map(ids.map((x, i) => [x, i]));
  return items
    .map((item, i) => ({ item, key: at.get(item.id) ?? ids.length + i }))
    .sort((a, b) => a.key - b.key)
    .map((x) => x.item);
}
