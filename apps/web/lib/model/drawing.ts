/**
 * The drawing schema while it is being written (wireframe D20): what is wrong in it, what it starts from, and the
 * values its preview is tried with. The engine reads and draws it; nothing here knows a sector.
 */
import {
  type AttributeState,
  availableValues,
  type CompiledModel,
  convertQuantity,
  type DraftDocument,
  type DrawingProblem,
  type DrawingSpec,
  type DrawingViewSpec,
  dimensionOf,
  drawingExpressions,
  type Expr,
  parseDrawing,
  refsOf,
  type Selections,
  writeDrawing,
} from "@cpq-platform/engine";
import { checkParsed, type FormulaProblem } from "./formula-check";

type Model = DraftDocument["model"];
export type ViewKind = DrawingViewSpec["kind"];

export type DrawingCheck =
  | { drawing: DrawingSpec; items: [from: number, to: number][][]; problem?: undefined }
  | {
      drawing?: undefined;
      items?: undefined;
      problem: Omit<FormulaProblem, "code"> & { code: FormulaProblem["code"] | DrawingProblem };
    };

/** Reads the text, then asks the engine about each measure and condition in it. */
export function checkDrawing(model: Model, cm: CompiledModel, text: string): DrawingCheck {
  const read = parseDrawing(text);
  if (!read.ok) return { problem: { code: read.problem, from: read.from, to: read.to, found: read.found } };
  for (const { expr, want } of drawingExpressions(read.drawing)) {
    const { problem } = checkParsed(model, cm, "", text, expr, read.spans, want === "bool" ? "boolean" : "number");
    if (!problem) continue;
    // Said of a formula, these two would not make sense of a measure.
    const code =
      problem.code === "not_a_number"
        ? "needs_number"
        : problem.code === "not_a_condition"
          ? "needs_yes_no"
          : problem.code;
    return { problem: { ...problem, code } };
  }
  return { drawing: read.drawing, items: read.items };
}

/** The attributes a drawing depends on, through the formulas it uses, in the model's order. */
export function attributesOf(model: Model, drawing: DrawingSpec): Set<string> {
  const seen = new Set<string>();
  const visit = (e: Expr) => {
    for (const id of refsOf(e)) {
      if (seen.has(id)) continue;
      seen.add(id);
      const formula = model.formulas.find((f) => f.id === id);
      if (formula) visit(formula.expr);
    }
  };
  for (const { expr } of drawingExpressions(drawing)) visit(expr);
  return new Set(model.attributes.flatMap((a) => (seen.has(a.id) ? [a.id] : [])));
}

/** What each attribute can still be, the ones already chosen asked without their own choice. */
export function statesOf(cm: CompiledModel, selections: Selections): Map<string, AttributeState> {
  const states = new Map<string, AttributeState>();
  for (const a of availableValues(cm, selections).attributes) {
    if (selections[a.id] === undefined) {
      states.set(a.id, a);
      continue;
    }
    const { [a.id]: _own, ...others } = selections;
    const free = availableValues(cm, others).attributes.find((x) => x.id === a.id);
    states.set(a.id, { ...a, options: free?.options, range: free?.range });
  }
  return states;
}

/** Values that give these attributes something to draw: what the engine settles by itself, else the middle of a range or the first option. */
export function sampleOf(model: Model, cm: CompiledModel, ids: ReadonlySet<string>): Selections {
  const out: Selections = {};
  for (const a of model.attributes) {
    if (!ids.has(a.id)) continue;
    const state = availableValues(cm, out).attributes.find((x) => x.id === a.id);
    if (!state || state.active === false || state.value !== undefined) continue;
    if (state.options) {
      const first = state.options.find((o) => o.allowed)?.id;
      if (first !== undefined && a.type !== "multiEnum") out[a.id] = first;
    } else if (state.range && Number.isFinite(state.range.min) && Number.isFinite(state.range.max)) {
      const { min, max } = state.range;
      const step = "step" in a && typeof a.step === "number" ? a.step : 1;
      const middle = min + Math.round((max - min) / 2 / step) * step;
      out[a.id] = middle > max ? min : middle;
    }
  }
  return out;
}

/** The model's own lengths, as expressions in millimetres. */
function lengthsOf(model: Model): Expr[] {
  const real = model.attributes.flatMap((a): Expr[] => {
    if (a.type !== "quantity" || dimensionOf(a.unit) !== "length") return [];
    const by = convertQuantity(1, a.unit, "mm") ?? 1;
    const ref: Expr = { k: "ref", id: a.id };
    return [by === 1 ? ref : { k: "arith", op: "*", a: ref, b: { k: "lit", v: by } }];
  });
  if (real.length) return real;
  // Whole numbers without a unit, too big to be a count.
  return model.attributes.flatMap((a): Expr[] =>
    a.type === "integer" && (a.max ?? 0) >= 100 ? [{ k: "ref", id: a.id }] : [],
  );
}

/** A view to start from: the product's outline with its two measures. */
export function startingView(model: Model, kind: ViewKind): DrawingViewSpec {
  const lengths = lengthsOf(model);
  const w = lengths[0] ?? { k: "lit", v: 1000 };
  const h = (kind === "elevation" ? lengths[2] : undefined) ?? lengths[1] ?? { k: "lit", v: 1000 };
  return {
    kind,
    w,
    h,
    items: [
      { k: "rect", w, h },
      { k: "dimension", w, h },
    ],
  };
}

export const SNIPPETS = ["rect", "corners", "side", "lines", "line", "circle", "text", "dimension", "when"] as const;
export type Snippet = (typeof SNIPPETS)[number];

/** A line for each thing that can be drawn, on a sheet as big as this one. */
export function snippetsOf(view: Pick<DrawingViewSpec, "w" | "h">, word: string): Record<Snippet, string> {
  const [size] = writeDrawing({ views: [{ kind: "plan", ...view, items: [{ k: "dimension", ...view }] }] })
    .split("\n")
    .slice(1);
  const both = (size ?? "").replace(/^\s*dimension /, "");
  const width = writeDrawing({ views: [{ kind: "plan", ...view, items: [{ k: "dimension", w: view.w }] }] })
    .split("\n")[1]
    ?.replace(/^\s*dimension /, "");
  return {
    rect: "rect 400 × 200 at center",
    corners: "rect 100 × 100 at corners solid",
    side: "rect 100 × 100 at mid(bottom) accent",
    lines: `line 0, 200 to ${width}, 200 muted repeat every 200`,
    line: `line 0, 0 to ${both} dashed`,
    circle: "circle 100 at center",
    text: `text ${JSON.stringify(word)} at 100, 100`,
    dimension: `dimension ${both}`,
    when: "if true: rect 100 × 100 at 0, 0",
  };
}

/** Where a view's lines are in the text: from its header to its closing brace. */
function blockOf(text: string, kind: ViewKind): { from: number; close: number } | null {
  const head = new RegExp(`^[ \\t]*view[ \\t]+${kind}\\b.*$`, "m").exec(text);
  if (!head) return null;
  const after = head.index + head[0].length;
  const close = /^[ \t]*\}/m.exec(text.slice(after));
  return { from: after, close: close ? after + close.index : text.length };
}

/** The text with one more line in this view: under the caret when it is in there, else at the view's end. */
export function withLine(
  text: string,
  kind: ViewKind,
  line: string,
  caret: number | null,
): { text: string; from: number; to: number } {
  const block = blockOf(text, kind);
  if (!block) return { text, from: text.length, to: text.length };
  const end = caret === null ? -1 : text.indexOf("\n", caret);
  const at = caret !== null && caret >= block.from && end >= 0 && end < block.close ? end + 1 : block.close;
  const before = text.slice(0, at);
  const start = `${before}${before.endsWith("\n") ? "" : "\n"}  `;
  return { text: `${start}${line}\n${text.slice(at)}`, from: start.length, to: start.length + line.length };
}

/** The text with this view after the others. */
export const withView = (text: string, view: DrawingViewSpec): string =>
  [text.trim(), writeDrawing({ views: [view] })].filter(Boolean).join("\n\n");
