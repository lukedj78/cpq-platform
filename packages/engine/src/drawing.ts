/**
 * The technical drawing of a configuration (F3.8.2): the model's drawing schema with every expression worked out, as
 * plain shapes in millimetres. Same model version and same choices, same drawing. It knows no product: a renderer, on
 * the page or in a PDF, only has to put the shapes on paper.
 */
import { type Expr, refsOf } from "./ast.ts";
import type { CompiledModel } from "./compile.ts";
import { singletonValue } from "./domain.ts";
import { measuresOf } from "./drawing-expressions.ts";
import { resolve } from "./engine.ts";
import { evalAV, evalB } from "./eval.ts";
import { compileExpr } from "./expr-compile.ts";
import type { DRAWING_TONES, DrawingItem, DrawingViewSpec, Selections } from "./schema.ts";

type Tone = (typeof DRAWING_TONES)[number];
type Shape =
  | { k: "rect"; x: number; y: number; w: number; h: number }
  /** Centre and diameter. */
  | { k: "circle"; x: number; y: number; d: number }
  | { k: "line"; x1: number; y1: number; x2: number; y2: number }
  | { k: "text"; x: number; y: number; text: string };
/** `item` is the place of its item in the schema's view, from 0. */
export type DrawingShape = Shape & { item: number; tone?: Tone; label?: string };
/** A quote: how long, from where, across (x) or down (y). */
export interface DrawingExtent {
  item: number;
  along: "x" | "y";
  from: number;
  length: number;
}
/** What a repeated shape is, how many and how far apart: «lamelle 10 × 200 mm». */
export interface DrawingNote {
  item: number;
  label: string;
  count: number;
  every: number;
}
export interface DrawingView {
  kind: "plan" | "elevation";
  /** The sheet, once the choices give it a size. */
  size: { w: number; h: number } | null;
  scale?: number;
  shapes: DrawingShape[];
  dimensions: DrawingExtent[];
  notes: DrawingNote[];
  /** Items left out: something they are drawn from is still to be chosen, or gives no measure (a division by zero). */
  unresolved: { item: number; needs: string[] }[];
  /** Some repetition went past what a drawing holds. */
  clipped: boolean;
}
export interface Drawing {
  schemaVersion: "drawing/1";
  product: { id: string; version: number };
  units: "mm";
  complete: boolean;
  views: DrawingView[];
}

/** Shapes in one view: far more than a page can show, few enough to draw while typing. */
const MOST = 2000;
/** Thousandths of a millimetre: what is under is the arithmetic's own noise. */
const tidy = (n: number) => Math.round(n * 1000) / 1000 + 0;
const NEAR = 1e-6;

/** The drawing of these choices; null when the model has none or the choices do not hold together. */
export function drawingOf(cm: CompiledModel, selections: Selections): Drawing | null {
  const spec = cm.model.drawing;
  if (!spec) return null;
  const { propagation, env } = resolve(cm, selections);
  if (!propagation.ok) return null;

  const number = (e: Expr, where: string): number | undefined => {
    const v = singletonValue(evalAV(compileExpr(cm, e, where), env, cm));
    return typeof v === "number" && Number.isFinite(v) ? v : undefined;
  };
  /** The attributes still open behind these expressions, through the formulas they use. */
  const openIn = (es: Expr[]): string[] => {
    const seen = new Set<string>();
    const open = new Set<string>();
    const visit = (e: Expr) => {
      for (const id of refsOf(e)) {
        if (seen.has(id)) continue;
        seen.add(id);
        const formula = cm.model.formulas.find((f) => f.id === id);
        if (formula) visit(formula.expr);
        else if (singletonValue(evalAV(compileExpr(cm, { k: "ref", id }, id), env, cm)) === undefined) open.add(id);
      }
    };
    for (const e of es) visit(e);
    return [...open].sort();
  };

  const draw = (view: DrawingViewSpec): DrawingView => {
    const own = `drawing ${view.kind}`;
    const w = number(view.w, own);
    const h = number(view.h, own);
    const out: DrawingView = {
      kind: view.kind,
      size: null,
      ...(view.scale ? { scale: view.scale } : {}),
      shapes: [],
      dimensions: [],
      notes: [],
      unresolved: [],
      clipped: false,
    };
    // Nothing has a place on a sheet without a size.
    if (w === undefined || h === undefined || w <= 0 || h <= 0) {
      out.unresolved.push({ item: -1, needs: openIn([view.w, view.h]) });
      return out;
    }
    const size = { w: tidy(w), h: tidy(h) };
    out.size = size;
    for (const [at, item] of view.items.entries()) drawItem(item, at, size, out, `${own}:${at + 1}`);
    return out;
  };

  const drawItem = (item: DrawingItem, at: number, size: { w: number; h: number }, out: DrawingView, where: string) => {
    if (item.when) {
      const b = evalB(compileExpr(cm, item.when, where), env, cm);
      if (!b.T) return;
      if (b.F) {
        out.unresolved.push({ item: at, needs: openIn([item.when]) });
        return;
      }
    }
    const measures = measuresOf(item);
    const values = new Map(measures.map((e) => [e, number(e, where)]));
    if ([...values.values()].includes(undefined)) {
      out.unresolved.push({ item: at, needs: openIn(measures) });
      return;
    }
    const n = (e: Expr) => values.get(e) as number;
    if (item.k === "dimension") {
      const from = { x: item.at ? n(item.at.x) : 0, y: item.at ? n(item.at.y) : 0 };
      for (const [along, e, start] of [
        ["x", item.w, from.x],
        ["y", item.h, from.y],
      ] as const)
        if (e && n(e) > 0) out.dimensions.push({ item: at, along, from: tidy(start), length: tidy(n(e)) });
      return;
    }

    const first = placed(item, size, n);
    if (!first.length) {
      out.unresolved.push({ item: at, needs: [] });
      return;
    }
    const { repeat } = item;
    const every = repeat ? n(repeat.every) : 0;
    // A step of nothing, or back: the shape stands once.
    const step = Math.max(every, 0);
    const along = repeat?.along ?? "y";
    const copies = !repeat
      ? 1
      : repeat.count
        ? Math.max(0, Math.floor(n(repeat.count) + NEAR))
        : step === 0
          ? 1
          : Math.max(1, Math.floor(((along === "x" ? size.w : size.h) - endOf(first, along)) / step + NEAR) + 1);
    const room = Math.floor((MOST - out.shapes.length) / first.length);
    const count = Math.min(copies, room);
    if (count < copies) out.clipped = true;
    const look = { item: at, ...(item.tone ? { tone: item.tone } : {}) };
    for (let i = 0; i < count; i++)
      first.forEach((shape, j) => {
        // One name for a shape and its twins; a repeated one is named in the notes.
        const label = item.label && !repeat && j === first.length - 1 ? { label: item.label } : {};
        out.shapes.push({ ...moved(shape, along, i * step), ...look, ...label });
      });
    if (repeat && item.label && count > 0) out.notes.push({ item: at, label: item.label, count, every: tidy(step) });
  };

  const views = spec.views.map(draw);
  return {
    schemaVersion: "drawing/1",
    product: { id: cm.model.id, version: cm.model.version },
    units: "mm",
    complete: views.every((v) => v.unresolved.length === 0),
    views,
  };
}

/** An item where it goes, before it is repeated; nothing when it has no size to be drawn with. */
function placed(
  item: Exclude<DrawingItem, { k: "dimension" }>,
  size: { w: number; h: number },
  n: (e: Expr) => number,
): Shape[] {
  if (item.k === "line")
    return [{ k: "line", x1: n(item.from.x), y1: n(item.from.y), x2: n(item.to.x), y2: n(item.to.y) }];
  if (item.k === "text") return [{ k: "text", x: n(item.at.x), y: n(item.at.y), text: item.text }];
  const w = item.k === "rect" ? n(item.w) : n(item.d);
  const h = item.k === "rect" ? n(item.h) : w;
  if (w <= 0 || h <= 0) return [];
  const right = size.w - w;
  const bottom = size.h - h;
  const corners = (): [number, number][] => {
    const { at } = item;
    switch (at?.k) {
      case undefined:
        return [[0, 0]];
      case "point":
        return [[n(at.x), n(at.y)]];
      case "center":
        return [[right / 2, bottom / 2]];
      case "corners":
        return [
          [0, 0],
          [right, 0],
          [0, bottom],
          [right, bottom],
        ];
      case "mid":
        if (at.side === "top" || at.side === "bottom") return [[right / 2, at.side === "top" ? 0 : bottom]];
        return [[at.side === "left" ? 0 : right, bottom / 2]];
    }
  };
  return corners().map(([x, y]) =>
    item.k === "rect" ? { k: "rect", x, y, w, h } : { k: "circle", x: x + w / 2, y: y + h / 2, d: w },
  );
}

/** How far down, or right, these shapes get. */
function endOf(shapes: Shape[], along: "x" | "y"): number {
  const ends = shapes.map((s) => {
    if (s.k === "line") return along === "x" ? Math.max(s.x1, s.x2) : Math.max(s.y1, s.y2);
    if (s.k === "circle") return s[along] + s.d / 2;
    if (s.k === "rect") return along === "x" ? s.x + s.w : s.y + s.h;
    return s[along];
  });
  return Math.max(...ends);
}

function moved(s: Shape, along: "x" | "y", by: number): Shape {
  const dx = along === "x" ? by : 0;
  const dy = along === "y" ? by : 0;
  if (s.k === "line")
    return { k: "line", x1: tidy(s.x1 + dx), y1: tidy(s.y1 + dy), x2: tidy(s.x2 + dx), y2: tidy(s.y2 + dy) };
  const at = { x: tidy(s.x + dx), y: tidy(s.y + dy) };
  if (s.k === "rect") return { ...s, ...at, w: tidy(s.w), h: tidy(s.h) };
  return s.k === "circle" ? { ...s, ...at, d: tidy(s.d) } : { ...s, ...at };
}
