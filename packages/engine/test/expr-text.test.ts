import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { packFiles } from "../sectors/export.ts";
import { E, type Expr } from "../src/ast.ts";
import { compile, evaluate } from "../src/engine.ts";
import { parseExpression, writeExpression } from "../src/expr-text.ts";

const read = (text: string): Expr => {
  const r = parseExpression(text);
  if (!r.ok) throw new Error(`${r.problem} at ${r.from}: ${r.found}`);
  return r.expr;
};

describe("an expression as text", () => {
  it("reads what a modeler types", () => {
    expect(read("width * depth / 1_000_000")).toEqual(E.div(E.mul("width", "depth"), 1_000_000));
    expect(read("a + b * c - d")).toEqual(E.sub(E.add("a", E.mul("b", "c")), "d"));
    expect(read("a - (b - c)")).toEqual(E.sub("a", E.sub("b", "c")));
    expect(read("ceil(width / 200) // one every 200 mm")).toEqual(E.fn("ceil", E.div("width", 200)));
    expect(read('if(led and side ≥ 2 or not (colour = "red"), 95, 0)')).toEqual(
      E.if(E.or(E.and(E.ref("led"), E.cmp(">=", "side", 2)), E.not(E.eq("colour", "red"))), 95, 0),
    );
    expect(read("a => b => c")).toEqual(E.implies(E.ref("a"), E.implies(E.ref("b"), E.ref("c"))));
    expect(read("-3 * -x")).toEqual(E.mul(-3, E.sub(0, "x")));
    expect(read("kind in (one, two)")).toEqual(E.in("kind", "one", "two"));
    expect(read("extras has led")).toEqual(E.has("extras", "led"));
    expect(read("count(extras) + sum(extras, led: 40, heater: 1500)")).toEqual(
      E.add(E.count("extras"), E.sum("extras", { led: 40, heater: 1500 })),
    );
    expect(read("lookup(weights, kg, colour, width)")).toEqual(E.lookup("weights", "kg", "colour", "width"));
    expect(read("`and` + 1")).toEqual(E.add("and", 1));
  });

  it.each([
    ["", "unfinished", 0, ""],
    ["width *", "unfinished", 7, ""],
    ["width * * 2", "unexpected", 8, "*"],
    ["(width + 2", "unfinished", 10, ""],
    ["width + 2)", "unexpected", 9, ")"],
    ["width depth", "unexpected", 6, "depth"],
    ["1.000,5", "unexpected", 5, ","],
    ["1 < 2 < 3", "unexpected", 6, "<"],
    ['colour = "red', "unclosed_text", 9, '"'],
    ["2 + sqrt(width)", "unknown_function", 4, "sqrt"],
    ["1 + round(width, 2)", "arguments", 4, "round(width, 2)"],
    ["min()", "arguments", 0, "min()"],
    ["width ^ 2", "unexpected", 6, "^"],
  ])("says where %j stops making sense", (text, problem, from, found) => {
    expect(parseExpression(text)).toMatchObject({ ok: false, problem, from, found });
  });

  it("refuses a text nested past any formula instead of running out of stack", () => {
    expect(parseExpression("(".repeat(50_000))).toMatchObject({ ok: false, problem: "too_deep" });
    expect(parseExpression("-".repeat(50_000))).toMatchObject({ ok: false, problem: "too_deep" });
    expect(parseExpression("not ".repeat(50_000))).toMatchObject({ ok: false, problem: "too_deep" });
  });

  it("knows where each part stands", () => {
    const text = "a + min(b, 2 * c)";
    const r = parseExpression(text);
    if (!r.ok) throw new Error(r.problem);
    const said = [...r.spans.values()].map(([from, to]) => text.slice(from, to));
    expect(said.sort()).toEqual(["2", "2 * c", "a", "a + min(b, 2 * c)", "b", "c", "min(b, 2 * c)"].sort());
  });

  it("writes every expression of the packs back as it was, worth the same", () => {
    for (const [path, json] of Object.entries(packFiles).filter(([p]) => p.endsWith(".model.json"))) {
      const model = JSON.parse(json);
      const again = structuredClone(model);
      for (const f of again.formulas) f.expr = read(writeExpression(f.expr));
      for (const c of again.constraints) c.expr = read(writeExpression(c.expr));
      for (const r of again.rules) r.when = read(writeExpression(r.when));
      expect(again, path).toEqual(model);
      expect(evaluate(compile(again), {})).toEqual(evaluate(compile(model), {}));
    }
  });

  it("keeps the sign of a minus zero, alone and as a weight", () => {
    for (const text of ["-0", "sum(a, one: -0)"]) expect(writeExpression(read(text))).toBe(text);
  });

  it("round trip: reading what was written gives the same expression", () => {
    const id = fc.constantFrom("a", "width", "and", "in", "min", "x_1");
    const option = fc.constantFrom("one", "or", "due tre", 'a"b');
    const amount = fc.oneof(fc.integer(), fc.double({ noNaN: true, noDefaultInfinity: true }));
    const { expr } = fc.letrec<{ expr: Expr }>((tie) => {
      const x = tie("expr");
      const pair = fc.record({ a: x, b: x });
      return {
        expr: fc.oneof(
          { depthSize: "small", withCrossShrink: true },
          fc.oneof(
            amount.map((v): Expr => ({ k: "lit", v })),
            fc.boolean().map((v): Expr => ({ k: "lit", v })),
            fc.string().map((v): Expr => ({ k: "lit", v })),
            id.map((v): Expr => ({ k: "ref", id: v })),
          ),
          x.map((a): Expr => ({ k: "not", a })),
          fc
            .record({ k: fc.constantFrom("and" as const, "or" as const), xs: fc.array(x, { maxLength: 3 }) })
            .map((e): Expr => e),
          pair.map((e): Expr => ({ k: "implies", ...e })),
          fc
            .record({ op: fc.constantFrom("==", "!=", "<", "<=", ">", ">="), a: x, b: x })
            .map((e) => ({ k: "cmp", ...e }) as Expr),
          fc.record({ op: fc.constantFrom("+", "-", "*", "/"), a: x, b: x }).map((e) => ({ k: "arith", ...e }) as Expr),
          fc
            .record({ a: x, vs: fc.array(option, { minLength: 1, maxLength: 3 }) })
            .map((e): Expr => ({ k: "in", ...e })),
          fc.record({ a: x, v: option }).map((e): Expr => ({ k: "has", ...e })),
          x.map((a): Expr => ({ k: "sum", a })),
          fc
            .record({ a: x, w: fc.dictionary(option, amount, { minKeys: 1, maxKeys: 2, noNullPrototype: true }) })
            .map((e): Expr => ({ k: "sum", ...e })),
          fc.tuple(x, x, x).map(([a, b, c]): Expr => ({ k: "fn", f: "clamp", xs: [a, b, c] })),
          fc.tuple(x, x, x).map(([c, t, e]): Expr => ({ k: "if", c, t, e })),
          fc
            .record({ keys: fc.array(x, { minLength: 1, maxLength: 2 }) })
            .map(({ keys }): Expr => ({ k: "lookup", table: "t", column: "in", keys })),
        ),
      };
    });
    fc.assert(
      fc.property(expr, (e) => {
        expect(read(writeExpression(e))).toEqual(e);
      }),
      { numRuns: 500 },
    );
  });
});
