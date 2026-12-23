/**
 * An expression as text and back (roadmap F3.1.3): what a modeler types becomes the typed AST of ADR 0008, never code.
 * `parseExpression(writeExpression(e))` is `e`, and the same text always gives the same expression. It reads the
 * grammar only: whether the ids exist and the types agree is checkExpression's answer.
 */
import type { ArithOp, CmpOp, Expr, FnName } from "./ast.ts";

/** How many values each function takes: from, and to when it is bounded. */
export const EXPRESSION_FUNCTIONS: Record<FnName | "if" | "count" | "sum" | "lookup", [number, number?]> = {
  min: [1],
  max: [1],
  ceil: [1, 1],
  floor: [1, 1],
  round: [1, 1],
  abs: [1, 1],
  ceilTo: [2, 2],
  floorTo: [2, 2],
  clamp: [3, 3],
  if: [3, 3],
  count: [1, 1],
  sum: [2],
  lookup: [3],
};
/** Words of the grammar: an id spelled like one is written between backticks. */
const WORDS = new Set(["and", "or", "not", "in", "has", "true", "false"]);

export type SyntaxProblem =
  /** The text stops where something is still to come. */
  | "unfinished"
  | "unexpected"
  | "unclosed_text"
  | "unknown_function"
  /** Not the number, or not the kind, of values the function takes. */
  | "arguments"
  | "too_deep";

export type ParsedExpression =
  | { ok: true; expr: Expr /** Where each part stands in the text. */; spans: Map<Expr, [from: number, to: number]> }
  | { ok: false; problem: SyntaxProblem; from: number; to: number /** The text it is about. */; found: string };

type Token = { kind: "number" | "text" | "id" | "sign" | "end"; value: string; from: number; to: number };

class SyntaxFault extends Error {
  constructor(
    readonly problem: SyntaxProblem,
    readonly at: { from: number; to: number },
  ) {
    super(problem);
  }
}

const TOKEN =
  /(\s+|\/\/[^\n]*)|(\d[\d_]*(?:\.\d+)?(?:[eE][+-]?\d+)?)|("(?:[^"\\\n]|\\.)*")|`([^`\n]+)`|([A-Za-z_][A-Za-z0-9_]*)|(=>|<=|>=|==|!=|<>|[-+*/×÷−=<>≤≥≠(),:])/uy;
const SAME: Record<string, string> = {
  "=": "==",
  "<>": "!=",
  "≠": "!=",
  "≤": "<=",
  "≥": ">=",
  "×": "*",
  "÷": "/",
  "−": "-",
};
const COMPARES = new Set(["==", "!=", "<", "<=", ">", ">="]);
/** Deeper than any formula a person writes, well under what the stack allows. */
const DEEPEST = 100;

function tokens(source: string): Token[] {
  const out: Token[] = [];
  let at = 0;
  while (at < source.length) {
    TOKEN.lastIndex = at;
    const m = TOKEN.exec(source);
    if (!m) throw new SyntaxFault(source[at] === '"' ? "unclosed_text" : "unexpected", { from: at, to: at + 1 });
    const from = at;
    at = TOKEN.lastIndex;
    const [, blank, number, text, quoted, id, sign] = m;
    const push = (kind: Token["kind"], value: string) => out.push({ kind, value, from, to: at });
    if (blank !== undefined) continue;
    if (number !== undefined) push("number", number.replaceAll("_", ""));
    else if (text !== undefined) {
      let value: unknown;
      try {
        value = JSON.parse(text);
      } catch {
        throw new SyntaxFault("unexpected", { from, to: at });
      }
      push("text", value as string);
    } else if (quoted !== undefined) push("id", quoted);
    // A word of the grammar is a sign, so that `and` between backticks stays an id.
    else if (id !== undefined) push(WORDS.has(id) ? "sign" : "id", id);
    else push("sign", SAME[sign as string] ?? (sign as string));
  }
  out.push({ kind: "end", value: "", from: source.length, to: source.length });
  return out;
}

export function parseExpression(source: string): ParsedExpression {
  const spans = new Map<Expr, [number, number]>();
  try {
    const list = tokens(source);
    let i = 0;
    let deep = 0;
    const now = () => list[i] as Token;
    const fail = (problem: SyntaxProblem, at: { from: number; to: number } = now()): never => {
      throw new SyntaxFault(problem, at);
    };
    const wrong = () => fail(now().kind === "end" ? "unfinished" : "unexpected");
    const is = (sign: string) => now().kind === "sign" && now().value === sign;
    const take = (sign: string) => {
      if (!is(sign)) return false;
      i++;
      return true;
    };
    const need = (sign: string) => take(sign) || wrong();
    /** Gives what `read` reads the place it was read from. */
    const placed = (read: () => Expr, from = now().from): Expr => {
      const e = read();
      spans.set(e, [from, (list[i - 1] as Token).to]);
      return e;
    };
    const inside = <T>(read: () => T): T => {
      if (++deep > DEEPEST) fail("too_deep");
      const r = read();
      deep--;
      return r;
    };

    const expression = (): Expr =>
      inside(() => {
        const { from } = now();
        const a = joined("or");
        return take("=>") ? placed(() => ({ k: "implies", a, b: expression() }), from) : a;
      });
    const joined = (k: "or" | "and"): Expr => {
      const { from } = now();
      const next = () => (k === "or" ? joined("and") : negated());
      const first = next();
      if (!is(k)) return first;
      return placed(() => {
        const xs = [first];
        while (take(k)) xs.push(next());
        return { k, xs };
      }, from);
    };
    const negated = (): Expr =>
      is("not")
        ? placed(() => {
            i++;
            return { k: "not", a: inside(negated) };
          })
        : compared();
    const compared = (): Expr => {
      const { from } = now();
      const a = added();
      if (now().kind === "sign" && COMPARES.has(now().value))
        return placed(() => {
          const op = now().value as CmpOp;
          i++;
          return { k: "cmp", op, a, b: added() };
        }, from);
      if (is("in"))
        return placed(() => {
          i++;
          need("(");
          const vs = [option()];
          while (take(",")) vs.push(option());
          need(")");
          return { k: "in", a, vs };
        }, from);
      if (is("has"))
        return placed(() => {
          i++;
          return { k: "has", a, v: option() };
        }, from);
      return a;
    };
    /** The id of an option: bare, or as a text. */
    const option = (): string => {
      const { kind, value } = now();
      if (kind !== "id" && kind !== "text") wrong();
      i++;
      return value;
    };
    const chain = (signs: string[], next: () => Expr): Expr => {
      const { from } = now();
      let a = next();
      while (now().kind === "sign" && signs.includes(now().value)) {
        const left = a;
        a = placed(() => {
          const op = now().value as ArithOp;
          i++;
          return { k: "arith", op, a: left, b: next() };
        }, from);
      }
      return a;
    };
    const added = () => chain(["+", "-"], () => chain(["*", "/"], signed));
    const signed = (): Expr =>
      is("-")
        ? placed(() => {
            i++;
            const { kind, value } = now();
            if (kind === "number") {
              i++;
              return { k: "lit", v: -Number(value) };
            }
            return { k: "arith", op: "-", a: { k: "lit", v: 0 }, b: inside(signed) };
          })
        : single();
    const single = (): Expr => {
      const token = now();
      if (take("(")) {
        const e = expression();
        need(")");
        return e;
      }
      return placed(() => {
        if (take("true")) return { k: "lit", v: true };
        if (take("false")) return { k: "lit", v: false };
        if (token.kind === "sign" || token.kind === "end") wrong();
        i++;
        if (token.kind === "number") {
          const v = Number(token.value);
          return Number.isFinite(v) ? { k: "lit", v } : fail("unexpected", token);
        }
        if (token.kind === "text") return { k: "lit", v: token.value };
        return is("(") ? called(token) : { k: "ref", id: token.value };
      });
    };
    const called = (name: Token): Expr => {
      need("(");
      const f = name.value;
      const args: Expr[] = [];
      const whole = () => ({ from: name.from, to: (list[i - 1] as Token).to });
      if (f === "all" || f === "any") {
        // A group of one or none: what `and` and `or` cannot say between two.
        while (!is(")")) {
          args.push(expression());
          if (!take(",")) break;
        }
        need(")");
        return { k: f === "all" ? "and" : "or", xs: args };
      }
      if (!Object.hasOwn(EXPRESSION_FUNCTIONS, f)) fail("unknown_function", name);
      if (f === "sum") {
        const a = expression();
        const w: Record<string, number> = {};
        while (take(",")) {
          const id = option();
          need(":");
          const minus = take("-");
          if (now().kind !== "number") wrong();
          w[id] = Number(now().value) * (minus ? -1 : 1);
          i++;
        }
        need(")");
        return { k: "sum", a, w };
      }
      if (!is(")")) {
        args.push(expression());
        while (take(",")) args.push(expression());
      }
      need(")");
      const [least, most] = EXPRESSION_FUNCTIONS[f as keyof typeof EXPRESSION_FUNCTIONS];
      if (args.length < least || (most !== undefined && args.length > most)) fail("arguments", whole());
      const [a, b, c] = args as [Expr, Expr, Expr];
      if (f === "count") return { k: "sum", a };
      if (f === "if") return { k: "if", c: a, t: b, e: c };
      if (f === "lookup") {
        if (a.k !== "ref" || b.k !== "ref") return fail("arguments", whole());
        return { k: "lookup", table: a.id, column: b.id, keys: args.slice(2) };
      }
      return { k: "fn", f: f as FnName, xs: args };
    };

    const expr = expression();
    if (now().kind !== "end") wrong();
    return { ok: true, expr, spans };
  } catch (e) {
    if (!(e instanceof SyntaxFault)) throw e;
    const { from, to } = e.at;
    return { ok: false, problem: e.problem, from, to, found: source.slice(from, to) };
  }
}

const LEVEL = { implies: 1, or: 2, and: 3, not: 4, cmp: 5, in: 5, has: 5, arith: 6 } as const;
const BARE = /^[A-Za-z_][A-Za-z0-9_]*$/;
const optionOf = (id: string) => (BARE.test(id) && !WORDS.has(id) ? id : JSON.stringify(id));

/** Minus zero keeps its sign, which a template would drop. */
const numberOf = (v: number) => (Object.is(v, -0) ? "-0" : String(v));

/** The text a modeler edits. `reserved` are more words an id cannot be written bare like, where the text sits in another. */
export function writeExpression(e: Expr, reserved?: ReadonlySet<string>): string {
  const nameOf = (id: string) => (BARE.test(id) && !WORDS.has(id) && !reserved?.has(id) ? id : `\`${id}\``);
  const level = (x: Expr): number => {
    if (x.k === "arith") return x.op === "+" || x.op === "-" ? 6 : 7;
    if ((x.k === "and" || x.k === "or") && x.xs.length < 2) return 9;
    return LEVEL[x.k as keyof typeof LEVEL] ?? 9;
  };
  const go = (x: Expr, least = 0): string => {
    const text = write(x);
    return level(x) < least ? `(${text})` : text;
  };
  const list = (xs: Expr[]) => xs.map((x) => go(x)).join(", ");
  const write = (x: Expr): string => {
    const own = level(x);
    switch (x.k) {
      case "lit":
        return typeof x.v === "string" ? JSON.stringify(x.v) : typeof x.v === "number" ? numberOf(x.v) : String(x.v);
      case "ref":
        return nameOf(x.id);
      case "not":
        return `not ${go(x.a, own)}`;
      case "and":
      case "or":
        if (x.xs.length < 2) return `${x.k === "and" ? "all" : "any"}(${list(x.xs)})`;
        return x.xs.map((y) => go(y, own + 1)).join(` ${x.k} `);
      case "implies":
        return `${go(x.a, own + 1)} => ${go(x.b, own)}`;
      case "cmp":
        return `${go(x.a, own + 1)} ${x.op === "==" ? "=" : x.op} ${go(x.b, own + 1)}`;
      case "in":
        return `${go(x.a, own + 1)} in (${x.vs.map(optionOf).join(", ")})`;
      case "has":
        return `${go(x.a, own + 1)} has ${optionOf(x.v)}`;
      case "sum":
        if (!x.w) return `count(${go(x.a)})`;
        return `sum(${[go(x.a), ...Object.entries(x.w).map(([id, w]) => `${optionOf(id)}: ${numberOf(w)}`)].join(", ")})`;
      case "arith":
        return `${go(x.a, own)} ${x.op} ${go(x.b, own + 1)}`;
      case "fn":
        return `${x.f}(${list(x.xs)})`;
      case "if":
        return `if(${list([x.c, x.t, x.e])})`;
      case "lookup":
        return `lookup(${[nameOf(x.table), nameOf(x.column), ...x.keys.map((y) => go(y))].join(", ")})`;
    }
  };
  return go(e);
}
