/**
 * A drawing schema as text and back (F3.8.4, board D20): one line for each shape, its measures in the same words as
 * the formulas.
 *
 *   view plan larghezza × profondita scale 1:50 {
 *     rect larghezza × profondita
 *     rect 120 × 120 at corners solid
 *     if montante_centrale: rect 120 × 120 at mid(bottom) accent "montante centrale"
 *     line 120, 200 to larghezza - 120, 200 muted "lamelle" repeat every 200
 *     dimension larghezza, profondita
 *   }
 *
 * `parseDrawing(writeDrawing(d))` is `d`, and the same text always gives the same schema. Like parseExpression it
 * reads the grammar only. Between two measures stands `×` (or `x`); a product inside one is written with `*`.
 */
import type { Expr } from "./ast.ts";
import { parseExpression, type SyntaxProblem, writeExpression } from "./expr-text.ts";
import {
  DRAWING_TONES,
  type DrawingItem,
  type DrawingPlace,
  type DrawingSpec,
  type DrawingViewSpec,
} from "./schema.ts";

export type DrawingProblem =
  | SyntaxProblem
  /** A shape outside a view, or a text without any. */
  | "view_expected"
  | "unknown_view"
  | "view_twice"
  /** The view's brace is never closed. */
  | "unclosed_view"
  | "unknown_shape"
  | "too_many";

export type ParsedDrawing =
  | {
      ok: true;
      drawing: DrawingSpec;
      /** Where each expression stands in the text. */
      spans: Map<Expr, [from: number, to: number]>;
      /** Where each item stands: `items[view][item]`. */
      items: [from: number, to: number][][];
    }
  | { ok: false; problem: DrawingProblem; from: number; to: number; found: string };

const SHAPES = ["rect", "circle", "line", "text", "dimension"] as const;
const SIDES = ["top", "bottom", "left", "right"] as const;
/** The words a line is cut by: an id spelled like one is written between backticks. */
const RESERVED: ReadonlySet<string> = new Set([
  ...DRAWING_TONES,
  ..."x at to scale repeat every across down corners mid center".split(" "),
]);
const MOST_ITEMS = 200;

interface Piece {
  kind: "word" | "text" | "sign" | "other" | "end";
  value: string;
  from: number;
  to: number;
  depth: number;
}
class Fault extends Error {
  constructor(
    readonly problem: DrawingProblem,
    readonly at: { from: number; to: number },
  ) {
    super(problem);
  }
}
const PIECE = /(\s+)|("(?:[^"\\\n]|\\.)*")|(`[^`\n]+`|\d[\w.]*)|([A-Za-z_]\w*)|(.)/uy;

/** A line in pieces, each as deep as the brackets round it. */
function piecesOf(line: string, start: number): Piece[] {
  const out: Piece[] = [];
  let depth = 0;
  let at = 0;
  while (at < line.length) {
    PIECE.lastIndex = at;
    const m = PIECE.exec(line) as RegExpExecArray;
    const from = start + at;
    at = PIECE.lastIndex;
    const [whole, blank, text, other, word] = m;
    if (blank !== undefined) continue;
    if (whole === '"') throw new Fault("unclosed_text", { from, to: start + line.length });
    if (whole === ")") depth--;
    const kind = text !== undefined ? "text" : other !== undefined ? "other" : word !== undefined ? "word" : "sign";
    out.push({ kind, value: whole, from, to: start + at, depth });
    if (whole === "(") depth++;
  }
  const end = start + line.trimEnd().length;
  out.push({ kind: "end", value: "", from: end, to: end, depth: 0 });
  return out;
}

class Line {
  private i = 0;
  constructor(
    private readonly source: string,
    private readonly pieces: Piece[],
    private readonly spans: Map<Expr, [number, number]>,
  ) {}
  get now() {
    return this.pieces[this.i] as Piece;
  }
  fail(problem: DrawingProblem, at: { from: number; to: number } = this.now): never {
    throw new Fault(problem, at);
  }
  wrong(): never {
    return this.fail(this.now.kind === "end" ? "unfinished" : "unexpected");
  }
  is(value: string) {
    return (this.now.kind === "word" || this.now.kind === "sign") && this.now.value === value;
  }
  take(value: string) {
    if (!this.is(value)) return false;
    this.i++;
    return true;
  }
  need(value: string) {
    if (!this.take(value)) this.wrong();
  }
  /** One of these words. */
  one<T extends string>(words: readonly T[]): T | undefined {
    const found = words.find((w) => this.is(w));
    if (found) this.i++;
    return found;
  }
  text(): string {
    if (this.now.kind !== "text") this.wrong();
    const at = this.now;
    let value: unknown;
    try {
      value = JSON.parse(at.value);
    } catch {
      this.fail("unexpected", at);
    }
    if (typeof value !== "string" || !value.trim() || value.length > 120) this.fail("unexpected", at);
    this.i++;
    return value as string;
  }
  whole(): number {
    const v = Number(this.now.value);
    if (this.now.kind !== "other" || !Number.isInteger(v) || v < 1 || v > 1000) this.wrong();
    this.i++;
    return v;
  }
  times() {
    if (!this.take("×")) this.need("x");
  }
  /** The expression from here to the next word or sign that is the line's own. */
  measure(condition = false): Expr {
    const first = this.i;
    const stops = (p: Piece) => {
      if (p.kind === "end") return true;
      if (p.depth > 0) return false;
      if (condition) return p.value === ":";
      if (p.kind === "text") return true;
      return p.kind === "word" ? RESERVED.has(p.value) : p.kind === "sign" && ",×:{}".includes(p.value);
    };
    while (!stops(this.now)) this.i++;
    const from = (this.pieces[first] as Piece).from;
    if (this.i === first) this.wrong();
    const to = (this.pieces[this.i - 1] as Piece).to;
    const read = parseExpression(this.source.slice(from, to));
    if (!read.ok) return this.fail(read.problem, { from: from + read.from, to: from + read.to });
    for (const [e, [a, b]] of read.spans) this.spans.set(e, [from + a, from + b]);
    return read.expr;
  }
  point() {
    const x = this.measure();
    this.need(",");
    return { x, y: this.measure() };
  }
}

function readView(line: Line): DrawingViewSpec {
  const kind = line.one(["plan", "elevation"]);
  if (!kind) return line.fail(line.now.kind === "end" ? "unfinished" : "unknown_view");
  const w = line.measure();
  line.times();
  const h = line.measure();
  let scale: number | undefined;
  if (line.take("scale")) {
    if (line.whole() !== 1) line.wrong();
    line.need(":");
    scale = line.whole();
  }
  line.need("{");
  if (line.now.kind !== "end") line.wrong();
  return { kind, w, h, ...(scale ? { scale } : {}), items: [] };
}

function readPlace(line: Line): DrawingPlace {
  if (line.take("corners")) return { k: "corners" };
  if (line.take("center")) return { k: "center" };
  if (line.take("mid")) {
    line.need("(");
    const side = line.one(SIDES) ?? line.wrong();
    line.need(")");
    return { k: "mid", side };
  }
  return { k: "point", ...line.point() };
}

function readItem(line: Line): DrawingItem {
  const when = line.take("if") ? { when: line.measure(true) } : {};
  if ("when" in when) line.need(":");
  const k = line.one(SHAPES);
  if (!k) return line.fail(line.now.kind === "end" ? "unfinished" : "unknown_shape");
  const done = <T extends DrawingItem>(item: T): T => (line.now.kind === "end" ? item : line.wrong());

  if (k === "dimension") {
    const down = line.take("down");
    const first = line.measure();
    const second = !down && line.take(",") ? line.measure() : undefined;
    const at = line.take("at") ? { at: line.point() } : {};
    return done({ k, ...(down ? { h: first } : { w: first, ...(second ? { h: second } : {}) }), ...at, ...when });
  }

  const look: Pick<Extract<DrawingItem, { k: "rect" }>, "tone" | "label" | "repeat"> = {};
  let at: DrawingPlace | undefined;
  const canPlace = k === "rect" || k === "circle";
  /** What follows the measures, in any order, each once. */
  const modifiers = () => {
    while (line.now.kind !== "end") {
      if (canPlace && !at && line.take("at")) at = readPlace(line);
      else if (!look.label && line.now.kind === "text") look.label = line.text();
      else if (!look.repeat && line.take("repeat")) {
        const count = line.is("every") ? {} : { count: line.measure() };
        line.need("every");
        const every = line.measure();
        look.repeat = { ...count, every, along: line.one(["across", "down"]) === "across" ? "x" : "y" };
      } else {
        const tone = look.tone ? undefined : line.one(DRAWING_TONES);
        if (!tone) line.wrong();
        look.tone = tone;
      }
    }
    return { ...look, ...when };
  };
  if (k === "rect") {
    const w = line.measure();
    line.times();
    const h = line.measure();
    const rest = modifiers();
    return { k, w, h, ...(at ? { at } : {}), ...rest };
  }
  if (k === "circle") {
    const d = line.measure();
    const rest = modifiers();
    return { k, d, ...(at ? { at } : {}), ...rest };
  }
  if (k === "line") {
    const from = line.point();
    line.need("to");
    return { k, from, to: line.point(), ...modifiers() };
  }
  const text = line.text();
  line.need("at");
  return { k, text, at: line.point(), ...modifiers() };
}

export function parseDrawing(source: string): ParsedDrawing {
  const spans = new Map<Expr, [number, number]>();
  const views: DrawingViewSpec[] = [];
  const items: [number, number][][] = [];
  let open: { view: DrawingViewSpec; from: number; to: number } | null = null;
  let start = 0;
  try {
    for (const text of source.split("\n")) {
      const pieces = piecesOf(text, start);
      start += text.length + 1;
      const first = pieces[0] as Piece;
      if (first.kind === "end") continue;
      const last = pieces[pieces.length - 2] as Piece;
      const line = new Line(source, pieces, spans);
      const all = { from: first.from, to: last.to };
      if (!open) {
        if (!line.take("view")) throw new Fault("view_expected", all);
        const named = line.now;
        const view = readView(line);
        if (views.some((v) => v.kind === view.kind)) throw new Fault("view_twice", named);
        views.push(view);
        items.push([]);
        open = { view, ...all };
      } else if (line.take("}")) {
        if (line.now.kind !== "end") line.wrong();
        open = null;
      } else {
        // The next view starts with this one still open.
        if (line.is("view")) throw new Fault("unclosed_view", open);
        if (open.view.items.length === MOST_ITEMS) throw new Fault("too_many", all);
        open.view.items.push(readItem(line));
        items.at(-1)?.push([all.from, all.to]);
      }
    }
    if (open) throw new Fault("unclosed_view", open);
    if (!views.length) throw new Fault("view_expected", { from: 0, to: 0 });
    return { ok: true, drawing: { views }, spans, items };
  } catch (e) {
    if (!(e instanceof Fault)) throw e;
    const { from, to } = e.at;
    return { ok: false, problem: e.problem, from, to, found: source.slice(from, to) };
  }
}

/** The text a modeler edits. */
export function writeDrawing(drawing: DrawingSpec): string {
  const say = (e: Expr) => writeExpression(e, RESERVED);
  const point = (p: { x: Expr; y: Expr }) => `${say(p.x)}, ${say(p.y)}`;
  const place = (at: DrawingPlace) => (at.k === "point" ? point(at) : at.k === "mid" ? `mid(${at.side})` : at.k);
  const shape = (item: DrawingItem): string => {
    switch (item.k) {
      case "rect":
        return `${say(item.w)} × ${say(item.h)}${item.at ? ` at ${place(item.at)}` : ""}`;
      case "circle":
        return `${say(item.d)}${item.at ? ` at ${place(item.at)}` : ""}`;
      case "line":
        return `${point(item.from)} to ${point(item.to)}`;
      case "text":
        return `${JSON.stringify(item.text)} at ${point(item.at)}`;
      case "dimension": {
        const [w, h] = [item.w && say(item.w), item.h && say(item.h)];
        return `${w ? [w, h].filter(Boolean).join(", ") : `down ${h ?? 0}`}${item.at ? ` at ${point(item.at)}` : ""}`;
      }
    }
  };
  const look = (item: DrawingItem): string => {
    if (item.k === "dimension") return "";
    const { tone, label, repeat } = item;
    return [
      tone,
      label && JSON.stringify(label),
      repeat &&
        `repeat ${repeat.count ? `${say(repeat.count)} ` : ""}every ${say(repeat.every)}${repeat.along === "x" ? " across" : ""}`,
    ]
      .filter(Boolean)
      .map((x) => ` ${x}`)
      .join("");
  };
  return drawing.views
    .map((v) =>
      [
        `view ${v.kind} ${say(v.w)} × ${say(v.h)}${v.scale ? ` scale 1:${v.scale}` : ""} {`,
        ...v.items.map((i) => `  ${i.when ? `if ${say(i.when)}: ` : ""}${i.k} ${shape(i)}${look(i)}`),
        "}",
      ].join("\n"),
    )
    .join("\n\n");
}
