/**
 * Synthetic models for the §5.3 budget: 50 attributes, 200 rules/constraints, with the
 * shapes seen in the two real models (enum implications, per-option size limits, linear
 * and nonlinear numeric constraints, disjunctions, defaults).
 *
 * Every constraint is checked against a hidden "planted" configuration and regenerated
 * if it would violate it, so generated models are always satisfiable (no trivial
 * contradictions that would make propagation stop early and look fast).
 */
import { E, type Expr } from "../src/ast.ts";
import type { ProductModelInput } from "../src/schema.ts";
import { mulberry32 } from "../src/walk.ts";

export interface SyntheticOptions {
  seed: number;
  enums?: number;
  booleans?: number;
  integers?: number;
  rules?: number;
}

export function syntheticModel(o: SyntheticOptions): ProductModelInput {
  const rnd = mulberry32(o.seed);
  const int = (a: number, b: number) => a + Math.floor(rnd() * (b - a + 1));
  const pick = <T>(xs: readonly T[]): T => xs[Math.floor(rnd() * xs.length)]!;
  const nEnum = o.enums ?? 30;
  const nBool = o.booleans ?? 10;
  const nInt = o.integers ?? 10;
  const nRules = o.rules ?? 200;

  const attributes: ProductModelInput["attributes"] = [];
  const planted: Record<string, string | number | boolean> = {};
  const enumOpts: Record<string, string[]> = {};
  for (let i = 0; i < nEnum; i++) {
    const id = `e${i}`;
    const opts = Array.from({ length: int(4, 10) }, (_, k) => `o${k}`);
    enumOpts[id] = opts;
    attributes.push({ id, type: "enum", options: opts.map((x) => ({ id: x })) });
    planted[id] = pick(opts);
  }
  for (let i = 0; i < nBool; i++) {
    attributes.push({ id: `b${i}`, type: "boolean" });
    planted[`b${i}`] = rnd() < 0.5;
  }
  for (let i = 0; i < nInt; i++) {
    attributes.push({ id: `n${i}`, type: "integer", min: 0, max: 5000 });
    planted[`n${i}`] = int(200, 4800);
  }
  const enums = Object.keys(enumOpts);
  const bools = Array.from({ length: nBool }, (_, i) => `b${i}`);
  const ints = Array.from({ length: nInt }, (_, i) => `n${i}`);
  const someOpts = (id: string) => {
    const opts = enumOpts[id]!;
    const k = int(1, Math.max(1, Math.floor(opts.length / 2)));
    return [...opts].sort(() => rnd() - 0.5).slice(0, k);
  };

  // Concrete check against the planted configuration (tiny interpreter for generated shapes).
  const holds = (e: Expr): boolean | number => {
    switch (e.k) {
      case "lit":
        return e.v as boolean | number;
      case "ref":
        return planted[e.id] as boolean | number;
      case "not":
        return !holds(e.a);
      case "and":
        return e.xs.every((x) => holds(x));
      case "or":
        return e.xs.some((x) => holds(x));
      case "implies":
        return !holds(e.a) || !!holds(e.b);
      case "in":
        return e.vs.includes(planted[(e.a as { id: string }).id] as string);
      case "cmp": {
        const a = holds(e.a) as number;
        const b = holds(e.b) as number;
        return e.op === "<="
          ? a <= b
          : e.op === ">="
            ? a >= b
            : e.op === "<"
              ? a < b
              : e.op === ">"
                ? a > b
                : e.op === "=="
                  ? a === b
                  : a !== b;
      }
      case "arith": {
        const a = holds(e.a) as number;
        const b = holds(e.b) as number;
        return e.op === "+" ? a + b : e.op === "-" ? a - b : e.op === "*" ? a * b : a / b;
      }
      default:
        throw new Error(e.k);
    }
  };

  const enumLit = (): Expr => {
    const id = pick(enums);
    return E.in(id, ...someOpts(id));
  };
  const guard = (): Expr => (rnd() < 0.7 ? enumLit() : E.ref(pick(bools)));

  const constraints: NonNullable<ProductModelInput["constraints"]> = [];
  const rules: NonNullable<ProductModelInput["rules"]> = [];
  let made = 0;
  let attempts = 0;
  while (made < nRules && attempts < nRules * 200) {
    attempts++;
    const kind = rnd();
    const id = `k${String(made).padStart(3, "0")}`;
    if (kind < 0.35) {
      // rule: if enum/bool condition then require/exclude options of another enum
      const when = guard();
      const target = pick(enums);
      const values = someOpts(target);
      const req = rnd() < 0.6;
      const body = req ? E.in(target, ...values) : E.not(E.in(target, ...values));
      if (!holds(E.implies(when, body))) continue;
      rules.push({ id, priority: 0, when, actions: [{ do: req ? "require" : "exclude", attr: target, values }] });
    } else if (kind < 0.55) {
      // per-option size limit: enum in S -> n <= k (or >=)
      const x = pick(ints);
      const k = int(500, 4500);
      const body = rnd() < 0.5 ? E.cmp("<=", x, k) : E.cmp(">=", x, k);
      const c = E.implies(guard(), body);
      if (!holds(c)) continue;
      constraints.push({ id, severity: "hard", message: id, expr: c });
    } else if (kind < 0.7) {
      // boolean coupling: bool -> enum restriction, or enum -> bool
      const b = pick(bools);
      const t = pick(enums);
      const c =
        rnd() < 0.5
          ? E.implies(E.ref(b), E.in(t, ...someOpts(t)))
          : E.implies(E.in(t, ...someOpts(t)), rnd() < 0.5 ? E.ref(b) : E.not(E.ref(b)));
      if (!holds(c)) continue;
      constraints.push({ id, severity: "hard", message: id, expr: c });
    } else if (kind < 0.82) {
      // linear: guard -> x + y <= k
      const [x, y] = [pick(ints), pick(ints)];
      if (x === y) continue;
      const c = E.implies(guard(), E.cmp("<=", E.add(x, y), int(3000, 9000)));
      if (!holds(c)) continue;
      constraints.push({ id, severity: "hard", message: id, expr: c });
    } else if (kind < 0.9) {
      // nonlinear: guard -> x * y <= k (area-like)
      const [x, y] = [pick(ints), pick(ints)];
      if (x === y) continue;
      const c = E.implies(guard(), E.cmp("<=", E.mul(x, y), int(2_000_000, 20_000_000)));
      if (!holds(c)) continue;
      constraints.push({ id, severity: "hard", message: id, expr: c });
    } else if (kind < 0.96) {
      // disjunction of three literals
      const c = E.or(...[0, 1, 2].map(() => (rnd() < 0.5 ? enumLit() : E.ref(pick(bools)))));
      if (!holds(c)) continue;
      constraints.push({ id, severity: "hard", message: id, expr: c });
    } else {
      const target = pick(enums);
      rules.push({
        id,
        priority: int(0, 5),
        when: guard(),
        actions: [{ do: "setDefault", attr: target, value: pick(enumOpts[target]!) }],
      });
    }
    made++;
  }
  return {
    schemaVersion: 1,
    id: `synthetic_${o.seed}`,
    version: 1,
    label: "synthetic",
    attributes,
    constraints,
    rules,
  };
}
