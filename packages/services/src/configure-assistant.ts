/**
 * Configuring by talking to eve (roadmap F4.9, board G9). eve reads what a product offers and proposes the values a
 * person asked for; the engine decides. Every proposal is evaluated and priced here, on the latest published version,
 * exactly as the configurator does: what is missing, what the model rules out and why, and the price. Nothing is
 * saved: the person applies the proposal in the configurator and saves it there (F4.9.6).
 */

import type { Db } from "@cpq-platform/db";
import {
  availableValues,
  compile,
  type DraftDocument,
  evaluate,
  explanationText,
  offeredOptions,
  priceWithOrgList,
  SelectionsSchema,
  type SelectionValue,
} from "@cpq-platform/engine";
import { type ServiceContext, ServiceError } from "./context.ts";
import { modelService } from "./models.ts";
import { priceListService } from "./price-lists.ts";

/** What a person can choose in a product, as eve reads it before proposing. */
export interface ConfigurableProduct {
  productId: string;
  name: string;
  version: number;
  modules: { id: string; label?: string }[];
  attributes: {
    id: string;
    label?: string;
    type: string;
    module?: string;
    required: boolean;
    unit?: string;
    min?: number;
    max?: number;
    options?: { id: string; label?: string }[];
  }[];
}

/** An attribute still to choose, with what the engine still allows for it. */
export interface MissingAttribute {
  id: string;
  label?: string;
  options?: (string | boolean)[];
  min?: number;
  max?: number;
}

/** The engine on a proposed configuration: what it decides, what is still missing, what it rules out, the price. */
export interface ConfigurationProposal {
  productId: string;
  version: number;
  status: "valid" | "validWithWarnings" | "incomplete" | "invalid";
  /** Every value the engine decided: the proposed ones and those that follow from them (rules, defaults). */
  values: Record<string, SelectionValue>;
  /** Attributes still to choose, each with what the engine still allows, in the order the configurator asks them. */
  missing: MissingAttribute[];
  /**
   * The one question to ask next (F4.9.2): the first attribute still missing, in the configurator's order, with what
   * the engine still allows. Null when nothing is missing, or when the proposal is refused (the refusal comes first).
   */
  ask: MissingAttribute | null;
  /** Why the proposal is refused: each constraint or rule in the model's words. */
  blocked: { id: string; kind: string; message: string }[];
  /** Values the model does not have (an unknown option, a number out of range). */
  errors: { attribute: string; message: string }[];
  /** Proposed attributes the engine ignored, because a rule hides them or they do not exist. */
  ignored: string[];
  warnings: { id: string; message: string }[];
  price: { currency: string; net: string; gross: string } | null;
}

function describe(productId: string, name: string, version: number, document: DraftDocument): ConfigurableProduct {
  return {
    productId,
    name,
    version,
    modules: document.model.modules.map((m) => ({ id: m.id, ...(m.label ? { label: m.label } : {}) })),
    attributes: document.model.attributes.map((a) => ({
      id: a.id,
      ...(a.label ? { label: a.label } : {}),
      type: a.type,
      ...(a.module ? { module: a.module } : {}),
      required: a.required !== false,
      ...("unit" in a && a.unit ? { unit: a.unit } : {}),
      ...("min" in a ? { min: a.min, max: a.max } : {}),
      ...("options" in a
        ? { options: a.options.map((o) => ({ id: o.id, ...(o.label ? { label: o.label } : {}) })) }
        : {}),
    })),
  };
}

export const configureAssistantService = {
  /** The latest published version of a product, as choices: modules, attributes, options and ranges. */
  async read(db: Db, ctx: ServiceContext, productId: string): Promise<ConfigurableProduct> {
    const v = await modelService.getLatestVersion(db, ctx, productId);
    return describe(productId, v.productName, v.number, v.document);
  },

  /** The engine's answer to a proposed configuration on the latest published version, priced for `date`. */
  async propose(
    db: Db,
    ctx: ServiceContext,
    p: { productId: string; selections: unknown; date: string; locale: string },
  ): Promise<ConfigurationProposal> {
    const parsed = SelectionsSchema.safeParse(p.selections);
    if (!parsed.success) throw new ServiceError("invalid", "selections: an object of attribute ids and values");
    const selections = parsed.data;
    const v = await modelService.getLatestVersion(db, ctx, p.productId);
    const orgList = await priceListService.forConfigurator(db, ctx, { date: p.date });
    const cm = compile(v.document.model);
    const e = evaluate(cm, selections);
    const label = new Map(v.document.model.attributes.map((a) => [a.id, a.label]));
    const offered = offeredOptions(cm, selections);
    const ranges = new Map(
      availableValues(cm, selections).attributes.flatMap((a) => (a.range ? [[a.id, a.range] as const] : [])),
    );
    const priced =
      e.status === "invalid"
        ? null
        : priceWithOrgList(cm, v.document.priceLists, selections, { date: p.date }, orgList);
    const missing: MissingAttribute[] = e.missing.map((id) => {
      const range = ranges.get(id);
      return {
        id,
        ...(label.get(id) ? { label: label.get(id) } : {}),
        ...(offered[id] ? { options: offered[id] } : {}),
        ...(range ? { min: range.min, max: range.max } : {}),
      };
    });
    return {
      productId: p.productId,
      version: v.number,
      status: e.status,
      values: e.values,
      missing,
      ask: e.status === "invalid" ? null : (missing[0] ?? null),
      blocked: e.violations.map((x) => ({ id: x.id, kind: x.kind, message: explanationText(x, p.locale) })),
      errors: e.selectionErrors.map((x) => ({ attribute: x.attr, message: x.message })),
      ignored: e.ignoredSelections,
      warnings: e.warnings.map((x) => ({ id: x.id, message: explanationText(x, p.locale) })),
      price: priced?.ok ? { currency: priced.currency, net: priced.net, gross: priced.gross } : null,
    };
  },
};
