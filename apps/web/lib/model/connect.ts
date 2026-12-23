/**
 * A line drawn by hand between two elements (F3.7.3, wireframe D3): what it means depends on what it joins. Pure: it
 * says what to write in the model; the forms ask for the rest and the draft's commands save it.
 */
import type { DraftDocument, Expr } from "@cpq-platform/engine";
import { type ElementRef, LOOSE, sameElement } from "./graph";
import { isAlways, addCondition as join, onlyWhen } from "./rule-tree";

type Model = DraftDocument["model"];

/**
 * `condition`: a Rule or a Constraint reads one thing more. `action`: a Rule changes an attribute. `new`: one attribute
 * acts on another, which takes a Rule or a Constraint of its own. `toggle`: a yes/no turns a module on.
 */
export interface Connection {
  makes: "condition" | "action" | "new" | "toggle";
  from: ElementRef;
  to: ElementRef;
}

const read = (ref: ElementRef) => ref.kind === "attribute" || ref.kind === "formula";

/** What this line would write, or nothing when the two cannot be joined that way. */
export function connection(model: Model, from: ElementRef, to: ElementRef): Connection | null {
  if (sameElement(from, to)) return null;
  // A Constraint limits what it reads: from either end it is the same line.
  if (from.kind === "constraint" && read(to)) return { makes: "condition", from: to, to: from };
  if (from.kind === "rule") return to.kind === "attribute" ? { makes: "action", from, to } : null;
  if (!read(from)) return null;
  if (to.kind === "rule" || to.kind === "constraint") return { makes: "condition", from, to };
  if (to.kind === "attribute") return { makes: "new", from, to };
  if (to.kind === "module" && to.id !== LOOSE && from.kind === "attribute") {
    const yesNo = model.attributes.find((a) => a.id === from.id)?.type === "boolean";
    // An attribute of the module would turn off its own question.
    const inside = model.attributes.find((a) => a.id === from.id)?.module === to.id;
    return yesNo && !inside ? { makes: "toggle", from, to } : null;
  }
  return null;
}

/** All that can be joined to this element, in the model's order. */
export function connectable(model: Model, from: ElementRef): ElementRef[] {
  const all: ElementRef[] = (["attribute", "rule", "constraint", "module", "formula"] as const).flatMap((kind) =>
    model[`${kind}s`].map(({ id }) => ({ kind, id })),
  );
  return all.filter((to) => connection(model, from, to));
}

/** The tree with one condition more: in the case it is about (`when`), or in what it wants (`must`). */
export function withCondition(tree: Expr, condition: Expr, side: "when" | "must"): Expr {
  if (isAlways(tree)) return condition;
  if (tree.k !== "implies") return side === "when" ? onlyWhen(tree, [], condition).when : both(tree, condition);
  return side === "when" ? { ...tree, a: both(tree.a, condition) } : { ...tree, b: both(tree.b, condition) };
}

const both = (tree: Expr, condition: Expr) => join(tree, [], condition).when;
