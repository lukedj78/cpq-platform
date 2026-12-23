/**
 * Compiles a validated ProductModel into an indexed form: references resolved to indices,
 * enum literals turned into bitmasks, types checked. Rules' require/exclude actions become
 * guarded hard constraints; module membership becomes a guard on the module toggle.
 */
import { type Expr, type FnName, refsOf } from "./ast.ts";
import { type AV, BOTH, FALSE, fullMask, num, TRUE } from "./domain.ts";
import { drawingExpressions } from "./drawing-expressions.ts";
import { type Attribute, type DataTable, type LocalizedText, type ProductModel, textIn } from "./schema.ts";
import { isUnit } from "./units.ts";

export type Ty = "bool" | "num" | "enum" | "set" | "str";

export type CExpr =
  | { k: "lit"; v: AV }
  | { k: "attr"; i: number }
  | { k: "formula"; i: number }
  | { k: "not"; a: CExpr }
  | { k: "and"; xs: CExpr[] }
  | { k: "or"; xs: CExpr[] }
  | { k: "implies"; a: CExpr; b: CExpr }
  | { k: "cmp"; op: "==" | "!=" | "<" | "<=" | ">" | ">="; a: CExpr; b: CExpr }
  | { k: "in"; i: number; m: bigint }
  | { k: "has"; i: number; bit: bigint }
  /** Weighted sum over the chosen options of a multiEnum; w[k] is option k's weight. */
  | { k: "sum"; i: number; w: number[] }
  | { k: "streq"; i: number; v: string }
  | { k: "arith"; op: "+" | "-" | "*" | "/"; a: CExpr; b: CExpr }
  | { k: "fn"; f: FnName; xs: CExpr[] }
  | { k: "if"; c: CExpr; t: CExpr; e: CExpr }
  | { k: "lookup"; t: number; col: number; keys: CKey[] };

/** A lookup key: an enum attribute (one option bit per table row) or a numeric expression. */
export type CKey = { k: "enum"; i: number; bits: bigint[] } | { k: "num"; c: CExpr };

/**
 * A data table ready for lookups. Each row's numeric keys are intervals: an exact key is the
 * point [v, v]; an upTo key is (previous breakpoint, v], with `loOpen` marking the open end.
 */
export interface CTable {
  id: string;
  columns: string[];
  keyKinds: ("str" | "num")[];
  rows: { keys: (string | number)[]; lo: number[]; hi: number[]; loOpen: boolean[]; values: number[] }[];
}

export type SourceKind = "constraint" | "rule";

export interface CConstraint {
  /** Position in evaluation order (sorted by id for determinism). */
  idx: number;
  id: string;
  kind: SourceKind;
  severity: "hard" | "soft";
  /** In the model's own language; `messages` has every language the model wrote it in (F1.6.2). */
  message: string;
  messages?: Record<string, string>;
  expr: CExpr;
  /** Attribute indices this constraint reads, including through formulas. */
  vars: number[];
}

export interface CDefault {
  source: string; // rule id or "attribute"
  priority: number;
  when: CExpr;
  attr: number;
  value: AV;
}

export interface CHide {
  ruleId: string;
  when: CExpr;
  attr: number;
}

export interface CAttribute {
  i: number;
  def: Attribute;
  ty: Ty;
  initial: AV;
  required: boolean;
  /** Toggle attribute index of the attribute's optional module, or -1. */
  guard: number;
}

export interface CompiledModel {
  model: ProductModel;
  attrs: CAttribute[];
  attrIndex: Map<string, number>;
  formulas: { id: string; expr: CExpr; vars: number[] }[];
  formulaIndex: Map<string, number>;
  tables: CTable[];
  constraints: CConstraint[]; // hard first? no: sorted by id; severity read at revise time
  hard: CConstraint[];
  soft: CConstraint[];
  /** For each attribute, indices (into hard) of constraints that read it. */
  watchers: number[][];
  defaults: CDefault[];
  hides: CHide[];
  diagnostics: Diagnostic[];
  /** Compile a standalone expression against this model (price conditions, visual params). Throws on type errors. */
  compileExpr: (e: Expr, where: string) => [CExpr, Ty];
}

export interface Diagnostic {
  level: "error" | "warning";
  code: string;
  message: string;
  where: string;
  /** The other elements it is about: the Rule on the other side of a conflict, the formulas of a cycle. */
  related?: string[];
  /** What the message names that is no element: the id nobody has any more, the options never selectable. */
  names?: string[];
}

class CompileError extends Error {}

/** A message in the model's own language, with every translation the model gives (F1.6.2). */
function localized(text: LocalizedText): { message: string; messages?: Record<string, string> } {
  return typeof text === "string" ? { message: text } : { message: textIn(text), messages: { ...text } };
}

function tyOfAttr(a: Attribute): Ty {
  switch (a.type) {
    case "boolean":
      return "bool";
    case "integer":
    case "decimal":
    case "quantity":
      return "num";
    case "enum":
      return "enum";
    case "multiEnum":
      return "set";
    case "string":
      return "str";
  }
}

export function initialDomain(a: Attribute): AV {
  switch (a.type) {
    case "boolean":
      return BOTH;
    case "integer":
      return num(a.min, a.max, true);
    case "decimal":
      return num(a.min, a.max, false);
    case "quantity":
      return num(a.min, a.max, a.integer ?? false);
    case "enum":
      return { t: "e", opts: a.options.map((o) => o.id), m: fullMask(a.options.length) };
    case "multiEnum":
      return { t: "m", opts: a.options.map((o) => o.id), must: 0n, may: fullMask(a.options.length) };
    case "string":
      return { t: "s", v: null };
  }
}

export function compileModel(model: ProductModel): CompiledModel {
  const diagnostics: Diagnostic[] = [];
  const err = (code: string, message: string, where: string, names?: string[]) =>
    diagnostics.push({ level: "error", code, message, where, ...(names ? { names } : {}) });

  // ids must be unique across attributes and formulas (they share the reference namespace)
  const seen = new Set<string>();
  for (const x of [...model.attributes, ...model.formulas]) {
    if (seen.has(x.id)) err("duplicate_id", `duplicate id "${x.id}"`, x.id);
    seen.add(x.id);
  }
  for (const list of [model.constraints, model.rules, model.modules] as { id: string }[][]) {
    const s = new Set<string>();
    for (const x of list) {
      if (s.has(x.id)) err("duplicate_id", `duplicate id "${x.id}"`, x.id);
      s.add(x.id);
    }
  }

  const attrIndex = new Map(model.attributes.map((a, i) => [a.id, i] as const));
  const formulaIndex = new Map(model.formulas.map((f, i) => [f.id, i] as const));
  const moduleToggle = new Map<string, number>();
  for (const m of model.modules) {
    if (m.toggle === undefined) {
      moduleToggle.set(m.id, -1);
      continue;
    }
    const t = attrIndex.get(m.toggle);
    const ta = t === undefined ? undefined : model.attributes[t];
    if (t === undefined || ta?.type !== "boolean") {
      err("bad_module_toggle", `module "${m.id}" toggle "${m.toggle}" must be a boolean attribute`, m.id);
      moduleToggle.set(m.id, -1);
    } else moduleToggle.set(m.id, t);
  }
  const guardOf = (moduleId: string | undefined, where: string): number => {
    if (moduleId === undefined) return -1;
    const g = moduleToggle.get(moduleId);
    if (g === undefined) {
      err("unknown_module", `unknown module "${moduleId}"`, where);
      return -1;
    }
    return g;
  };

  // Units (F1.1.3): a unit outside the catalogue cannot be converted, so the model says so.
  const unknownUnit = (unit: string, where: string) =>
    diagnostics.push({
      level: "warning",
      code: "unknown_unit",
      message: `"${unit}" is not a known unit, so it cannot be converted`,
      where,
    });
  for (const f of model.formulas) if (f.unit !== undefined && !isUnit(f.unit)) unknownUnit(f.unit, f.id);
  for (const t of model.tables)
    for (const c of t.columns) if (c.unit !== undefined && !isUnit(c.unit)) unknownUnit(c.unit, `${t.id}.${c.id}`);

  const attrs: CAttribute[] = model.attributes.map((def, i) => ({
    i,
    def,
    ty: tyOfAttr(def),
    initial: initialDomain(def),
    required: def.required ?? true,
    guard: guardOf(def.module, def.id),
  }));
  for (const a of attrs) {
    const d = a.def;
    if ((d.type === "integer" || d.type === "decimal" || d.type === "quantity") && d.min > d.max)
      err("empty_range", `min > max`, d.id);
    if (d.type === "quantity" && !isUnit(d.unit)) unknownUnit(d.unit, d.id);
    if (d.type === "enum" || d.type === "multiEnum") {
      const ids = new Set(d.options.map((o) => o.id));
      if (ids.size !== d.options.length) err("duplicate_option", "duplicate option id", d.id);
    }
  }

  const tableIndex = new Map<string, number>();
  const tables: CTable[] = model.tables.map((t, ti) => compileTable(t, ti, tableIndex, diagnostics));

  // Formula cycle detection (formulas may reference formulas).
  const fState = new Map<string, 0 | 1 | 2>();
  const visit = (fid: string, stack: string[]) => {
    const st = fState.get(fid);
    if (st === 2) return;
    if (st === 1) {
      diagnostics.push({
        level: "error",
        code: "formula_cycle",
        message: `formula cycle: ${[...stack, fid].join(" -> ")}`,
        where: fid,
        related: stack.slice(stack.indexOf(fid) + 1),
      });
      return;
    }
    fState.set(fid, 1);
    const f = model.formulas[formulaIndex.get(fid)!]!;
    for (const r of refsOf(f.expr)) if (formulaIndex.has(r)) visit(r, [...stack, fid]);
    fState.set(fid, 2);
  };
  for (const f of model.formulas) visit(f.id, []);
  const hasCycle = diagnostics.some((d) => d.code === "formula_cycle");

  const formulaTy: Ty[] = [];
  const compileExpr = (e: Expr, where: string): [CExpr, Ty] => {
    const fail = (msg: string, names?: string[]): never => {
      err("type_error", msg, where, names);
      throw new CompileError(msg);
    };
    const want = (x: Expr, ty: Ty): CExpr => {
      const [c, t] = compileExpr(x, where);
      if (t !== ty) fail(`expected ${ty}, got ${t}`);
      return c;
    };
    const enumAttr = (x: Expr): CAttribute => {
      if (x.k !== "ref") return fail("membership needs a direct attribute reference");
      const i = attrIndex.get(x.id);
      if (i === undefined) return fail(`unknown attribute "${x.id}"`, [x.id]);
      return attrs[i]!;
    };
    const maskOf = (a: CAttribute, vs: string[]): bigint => {
      const opts = (a.initial as { opts: readonly string[] }).opts;
      let m = 0n;
      for (const v of vs) {
        const k = opts.indexOf(v);
        if (k < 0) fail(`"${v}" is not an option of ${a.def.id}`);
        m |= 1n << BigInt(k);
      }
      return m;
    };
    switch (e.k) {
      case "lit":
        if (typeof e.v === "boolean") return [{ k: "lit", v: e.v ? TRUE : FALSE }, "bool"];
        if (typeof e.v === "number") return [{ k: "lit", v: num(e.v, e.v, Number.isInteger(e.v)) }, "num"];
        return [{ k: "lit", v: { t: "s", v: e.v } }, "str"];
      case "ref": {
        const i = attrIndex.get(e.id);
        if (i !== undefined) return [{ k: "attr", i }, attrs[i]!.ty];
        const f = formulaIndex.get(e.id);
        if (f !== undefined) {
          if (hasCycle) fail("formula cycle");
          return [{ k: "formula", i: f }, formulaTy[f] ?? fail(`formula "${e.id}" used before it is compiled`)];
        }
        return fail(`unknown reference "${e.id}"`, [e.id]);
      }
      case "not":
        return [{ k: "not", a: want(e.a, "bool") }, "bool"];
      case "and":
      case "or":
        return [{ k: e.k, xs: e.xs.map((x) => want(x, "bool")) }, "bool"];
      case "implies":
        return [{ k: "implies", a: want(e.a, "bool"), b: want(e.b, "bool") }, "bool"];
      case "in": {
        const a = enumAttr(e.a);
        if (a.ty !== "enum") fail(`"in" needs an enum attribute, ${a.def.id} is ${a.ty}`);
        return [{ k: "in", i: a.i, m: maskOf(a, e.vs) }, "bool"];
      }
      case "has": {
        const a = enumAttr(e.a);
        if (a.ty !== "set") fail(`"has" needs a multiEnum attribute, ${a.def.id} is ${a.ty}`);
        return [{ k: "has", i: a.i, bit: maskOf(a, [e.v]) }, "bool"];
      }
      case "sum": {
        const a = enumAttr(e.a);
        if (a.ty !== "set") fail(`count and sum need a multiEnum attribute, ${a.def.id} is ${a.ty}`);
        const opts = (a.initial as { opts: readonly string[] }).opts;
        for (const k of Object.keys(e.w ?? {})) if (!opts.includes(k)) fail(`"${k}" is not an option of ${a.def.id}`);
        return [{ k: "sum", i: a.i, w: opts.map((o) => (e.w ? (e.w[o] ?? 0) : 1)) }, "num"];
      }
      case "cmp": {
        // enum / string / boolean equality against a literal
        if (e.op === "==" || e.op === "!=") {
          for (const [x, y] of [
            [e.a, e.b],
            [e.b, e.a],
          ] as const) {
            if (x.k === "ref" && y.k === "lit") {
              const i = attrIndex.get(x.id);
              const a = i === undefined ? undefined : attrs[i]!;
              if (a?.ty === "enum") {
                if (typeof y.v !== "string") fail(`compare ${a.def.id} with a string`);
                const c: CExpr = { k: "in", i: a.i, m: maskOf(a, [y.v as string]) };
                return [e.op === "==" ? c : { k: "not", a: c }, "bool"];
              }
              if (a?.ty === "bool") {
                if (typeof y.v !== "boolean") fail(`compare ${a.def.id} with a boolean`);
                const c: CExpr = { k: "attr", i: a.i };
                return [(e.op === "==") === y.v ? c : { k: "not", a: c }, "bool"];
              }
              if (a?.ty === "str") {
                if (typeof y.v !== "string") fail(`compare ${a.def.id} with a string`);
                const c: CExpr = { k: "streq", i: a.i, v: y.v as string };
                return [e.op === "==" ? c : { k: "not", a: c }, "bool"];
              }
            }
          }
        }
        const [a, ta] = compileExpr(e.a, where);
        const [b, tb] = compileExpr(e.b, where);
        if (ta !== "num" || tb !== "num")
          fail(`comparison "${e.op}" supports numbers, or enum/boolean/string against a literal (got ${ta}, ${tb})`);
        return [{ k: "cmp", op: e.op, a, b }, "bool"];
      }
      case "arith":
        return [{ k: "arith", op: e.op, a: want(e.a, "num"), b: want(e.b, "num") }, "num"];
      case "fn":
        if ((e.f === "ceil" || e.f === "floor" || e.f === "abs" || e.f === "round") && e.xs.length !== 1)
          fail(`${e.f} takes one argument`);
        if (e.f === "ceilTo" || e.f === "floorTo") {
          // The step is a positive number written in the model, so rounding stays exact and narrowable.
          const step = e.xs[1];
          if (e.xs.length !== 2 || step?.k !== "lit" || typeof step.v !== "number" || !(step.v > 0))
            fail(`${e.f} takes a value and a positive number step`);
        }
        if (e.f === "clamp" && e.xs.length !== 3) fail("clamp takes a value, a minimum and a maximum");
        return [{ k: "fn", f: e.f, xs: e.xs.map((x) => want(x, "num")) }, "num"];
      case "if": {
        const c = want(e.c, "bool");
        const [t, tt] = compileExpr(e.t, where);
        const [f, tf] = compileExpr(e.e, where);
        if (tt !== tf) fail(`if branches differ: ${tt} vs ${tf}`);
        if (tt !== "num" && tt !== "bool") fail("if supports numeric or boolean branches");
        return [{ k: "if", c, t, e: f }, tt];
      }
      case "lookup": {
        const ti = tableIndex.get(e.table);
        if (ti === undefined) return fail(`unknown table "${e.table}"`);
        const t = tables[ti]!;
        const col = t.columns.indexOf(e.column);
        if (col < 0) fail(`"${e.column}" is not a column of table ${t.id}`);
        if (e.keys.length !== t.keyKinds.length)
          fail(`table ${t.id} takes ${t.keyKinds.length} key(s), got ${e.keys.length}`);
        const keys = e.keys.map((x, n): CKey => {
          if (t.keyKinds[n] === "num") return { k: "num", c: want(x, "num") };
          const a = enumAttr(x);
          if (a.ty !== "enum") fail(`key ${n + 1} of table ${t.id} needs an enum attribute, ${a.def.id} is ${a.ty}`);
          return { k: "enum", i: a.i, bits: t.rows.map((r) => maskOf(a, [r.keys[n] as string])) };
        });
        return [{ k: "lookup", t: ti, col, keys }, "num"];
      }
    }
  };

  // Formulas in dependency order.
  const formulas = Array.from({ length: model.formulas.length }) as CompiledModel["formulas"];
  const fDone = new Set<number>();
  const compileFormula = (fi: number) => {
    if (fDone.has(fi)) return;
    fDone.add(fi);
    const f = model.formulas[fi]!;
    for (const r of refsOf(f.expr)) {
      const dep = formulaIndex.get(r);
      if (dep !== undefined && !hasCycle) compileFormula(dep);
    }
    try {
      const [c, t] = compileExpr(f.expr, `formula ${f.id}`);
      if (t !== "num") err("type_error", "formulas are numeric", `formula ${f.id}`);
      formulaTy[fi] = t;
      formulas[fi] = { id: f.id, expr: c, vars: [] };
    } catch (e) {
      if (!(e instanceof CompileError)) throw e;
      formulaTy[fi] = "num";
      formulas[fi] = { id: f.id, expr: { k: "lit", v: num(-Infinity, Infinity, false) }, vars: [] };
    }
  };
  if (!hasCycle) for (let i = 0; i < model.formulas.length; i++) compileFormula(i);

  const varsOf = (c: CExpr, out: Set<number>): Set<number> => {
    switch (c.k) {
      case "lit":
        break;
      case "attr":
      case "in":
      case "has":
      case "sum":
      case "streq":
        out.add(c.i);
        break;
      case "formula":
        varsOf(formulas[c.i]!.expr, out);
        break;
      case "not":
        varsOf(c.a, out);
        break;
      case "and":
      case "or":
      case "fn":
        for (const x of c.xs) varsOf(x, out);
        break;
      case "implies":
      case "cmp":
      case "arith":
        varsOf(c.a, out);
        varsOf(c.b, out);
        break;
      case "if":
        varsOf(c.c, out);
        varsOf(c.t, out);
        varsOf(c.e, out);
        break;
      case "lookup":
        for (const key of c.keys) {
          if (key.k === "enum") out.add(key.i);
          else varsOf(key.c, out);
        }
        break;
    }
    return out;
  };
  if (!hasCycle) for (const f of formulas) f.vars = [...varsOf(f.expr, new Set())].sort((a, b) => a - b);

  const guarded = (g: number, c: CExpr): CExpr => (g < 0 ? c : { k: "implies", a: { k: "attr", i: g }, b: c });

  const raw: Omit<CConstraint, "idx">[] = [];
  const defaults: CDefault[] = [];
  const hides: CHide[] = [];

  if (!hasCycle) {
    for (const c of model.constraints) {
      try {
        const [x, t] = compileExpr(c.expr, `constraint ${c.id}`);
        if (t !== "bool") err("type_error", "constraint must be boolean", `constraint ${c.id}`);
        const expr = guarded(guardOf(c.module, c.id), x);
        raw.push({
          id: c.id,
          kind: "constraint",
          severity: c.severity,
          ...localized(c.message),
          expr,
          vars: [...varsOf(expr, new Set())].sort((a, b) => a - b),
        });
      } catch (e) {
        if (!(e instanceof CompileError)) throw e;
      }
    }
    for (const r of model.rules) {
      let when: CExpr;
      try {
        const [w, t] = compileExpr(r.when, `rule ${r.id}`);
        if (t !== "bool") {
          err("type_error", "rule condition must be boolean", `rule ${r.id}`);
          continue;
        }
        when = w;
      } catch (e) {
        if (!(e instanceof CompileError)) throw e;
        continue;
      }
      const g = guardOf(r.module, r.id);
      const gWhen: CExpr = g < 0 ? when : { k: "and", xs: [{ k: "attr", i: g }, when] };
      r.actions.forEach((act, n) => {
        const ai = attrIndex.get(act.attr);
        if (ai === undefined) {
          err("unknown_reference", `unknown attribute "${act.attr}"`, `rule ${r.id}`, [act.attr]);
          return;
        }
        const a = attrs[ai]!;
        const where = `rule ${r.id}`;
        if (act.do === "hide") {
          hides.push({ ruleId: r.id, when: gWhen, attr: ai });
          return;
        }
        if (act.do === "setDefault") {
          const v = literalDomain(a, act.value);
          if (!v) err("type_error", `default ${String(act.value)} does not fit ${a.def.id}`, where);
          else defaults.push({ source: r.id, priority: r.priority, when: gWhen, attr: ai, value: v });
          return;
        }
        // require / exclude -> guarded hard constraint
        let member: CExpr;
        if (a.ty === "enum") {
          const opts = (a.initial as { opts: readonly string[] }).opts;
          let m = 0n;
          for (const v of act.values) {
            const k = typeof v === "string" ? opts.indexOf(v) : -1;
            if (k < 0) {
              err("type_error", `"${String(v)}" is not an option of ${a.def.id}`, where);
              return;
            }
            m |= 1n << BigInt(k);
          }
          member = { k: "in", i: ai, m };
        } else if (a.ty === "bool" && act.values.length === 1 && typeof act.values[0] === "boolean") {
          member = act.values[0] ? { k: "attr", i: ai } : { k: "not", a: { k: "attr", i: ai } };
        } else {
          err("type_error", `require/exclude supports enum and boolean attributes`, where);
          return;
        }
        const body: CExpr = act.do === "require" ? member : { k: "not", a: member };
        const expr: CExpr = { k: "implies", a: gWhen, b: body };
        raw.push({
          id: r.actions.length > 1 ? `${r.id}.${n}` : r.id,
          kind: "rule",
          severity: "hard",
          ...localized(r.message ?? `${r.id}: ${act.do} ${act.attr} ${act.values.join("|")}`),
          expr,
          vars: [...varsOf(expr, new Set())].sort((x, y) => x - y),
        });
      });
    }
    // Attribute-level defaults: lowest priority, unconditional (guarded by the module).
    for (const a of attrs) {
      if (a.def.default === undefined) continue;
      const v = literalDomain(a, a.def.default as never);
      if (!v) err("type_error", `default does not fit`, a.def.id);
      else
        defaults.push({
          source: `attribute:${a.def.id}`,
          priority: Number.MIN_SAFE_INTEGER,
          when: a.guard < 0 ? { k: "lit", v: TRUE } : { k: "attr", i: a.guard },
          attr: a.i,
          value: v,
        });
    }
  }

  // Visual description (F1.2.2) and drawing (F3.8.1): type-checked with the model, not first at drawing time.
  if (!hasCycle && (model.visual || model.drawing)) {
    const check = (e: Expr, ty: Ty | undefined, where: string) => {
      try {
        const [, t] = compileExpr(e, where);
        if (ty && t !== ty) err("type_error", `expected ${ty}, got ${t}`, where);
      } catch (x) {
        if (!(x instanceof CompileError)) throw x;
      }
    };
    for (const node of model.visual?.nodes ?? []) {
      if (node.when) check(node.when, "bool", `visual ${node.id}`);
      for (const [k, e] of Object.entries(node.params)) check(e, undefined, `visual ${node.id}.${k}`);
      if (node.repeat) check(node.repeat, "num", `visual ${node.id}.repeat`);
    }
    for (const { expr, want, where } of drawingExpressions(model.drawing)) check(expr, want, where);
  }

  // Determinism: evaluation order depends only on ids, never on declaration order.
  raw.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const constraints: CConstraint[] = raw.map((c, idx) => ({ ...c, idx }));
  const hard = constraints.filter((c) => c.severity === "hard").map((c, idx) => ({ ...c, idx }));
  const soft = constraints.filter((c) => c.severity === "soft").map((c, idx) => ({ ...c, idx }));
  const watchers: number[][] = attrs.map(() => []);
  for (const c of hard) for (const v of c.vars) watchers[v]!.push(c.idx);
  defaults.sort(
    (a, b) => b.priority - a.priority || (a.source < b.source ? -1 : a.source > b.source ? 1 : a.attr - b.attr),
  );
  hides.sort((a, b) => (a.ruleId < b.ruleId ? -1 : a.ruleId > b.ruleId ? 1 : a.attr - b.attr));

  const standalone = (e: Expr, where: string): [CExpr, Ty] => {
    const before = diagnostics.length;
    try {
      return compileExpr(e, where);
    } finally {
      diagnostics.length = before; // standalone errors are thrown, not recorded on the model
    }
  };
  return {
    model,
    attrs,
    attrIndex,
    formulas,
    formulaIndex,
    tables,
    constraints,
    hard,
    soft,
    watchers,
    defaults,
    hides,
    diagnostics,
    compileExpr: standalone,
  };
}

/** Domain holding exactly one literal value, or undefined if it does not fit the attribute. */
export function literalDomain(a: CAttribute, v: unknown): AV | undefined {
  const d = a.initial;
  switch (d.t) {
    case "b":
      return typeof v === "boolean" ? (v ? TRUE : FALSE) : undefined;
    case "n": {
      if (typeof v !== "number" || v < d.lo || v > d.hi || (d.int && !Number.isInteger(v))) return undefined;
      return num(v, v, d.int);
    }
    case "e": {
      const k = typeof v === "string" ? d.opts.indexOf(v) : -1;
      return k < 0 ? undefined : { t: "e", opts: d.opts, m: 1n << BigInt(k) };
    }
    case "m": {
      if (!Array.isArray(v)) return undefined;
      let m = 0n;
      for (const x of v) {
        const k = typeof x === "string" ? d.opts.indexOf(x) : -1;
        if (k < 0) return undefined;
        m |= 1n << BigInt(k);
      }
      return { t: "m", opts: d.opts, must: m, may: m };
    }
    case "s":
      return typeof v === "string" ? { t: "s", v } : undefined;
  }
}

/** Checks a data table's shape and turns its keys into intervals (see CTable). */
function compileTable(t: DataTable, ti: number, index: Map<string, number>, diagnostics: Diagnostic[]): CTable {
  const where = `table ${t.id}`;
  const err = (code: string, message: string) => diagnostics.push({ level: "error", code, message, where });
  if (index.has(t.id)) err("duplicate_id", `duplicate id "${t.id}"`);
  else index.set(t.id, ti);
  for (const [what, xs] of [
    ["key", t.keys],
    ["column", t.columns],
  ] as const) {
    const ids = xs.map((x) => x.id);
    if (new Set(ids).size !== ids.length) err("duplicate_id", `duplicate ${what} id in table ${t.id}`);
  }
  if (t.rows.length === 0) err("empty_table", `table ${t.id} has no rows`);
  const nk = t.keys.length;
  const rows = t.rows.filter((r, n) => {
    if (r.keys.length === nk && r.values.length === t.columns.length) return true;
    err("bad_row", `row ${n + 1} of table ${t.id} needs ${nk} key(s) and ${t.columns.length} value(s)`);
    return false;
  });
  const keyKinds = t.keys.map((k, n): "str" | "num" => {
    const strs = rows.filter((r) => typeof r.keys[n] === "string").length;
    if (strs > 0 && strs < rows.length) err("bad_row", `key ${k.id} of table ${t.id} mixes text and numbers`);
    if (strs > 0 && k.match === "upTo") err("bad_row", `key ${k.id} of table ${t.id} matches "upTo" and needs numbers`);
    return strs > 0 ? "str" : "num";
  });
  const seen = new Set<string>();
  for (const r of rows) {
    const sig = JSON.stringify(r.keys);
    if (seen.has(sig)) err("duplicate_row", `table ${t.id} has two rows for ${r.keys.join(", ")}`);
    seen.add(sig);
  }
  // Breakpoints of each upTo key: a value v falls on the smallest breakpoint >= v.
  const breaks = t.keys.map((k, n) =>
    k.match === "upTo" && keyKinds[n] === "num"
      ? [...new Set(rows.map((r) => r.keys[n] as number))].sort((a, b) => a - b)
      : [],
  );
  return {
    id: t.id,
    columns: t.columns.map((c) => c.id),
    keyKinds,
    rows: rows.map((r) => {
      const lo: number[] = [];
      const hi: number[] = [];
      const loOpen: boolean[] = [];
      r.keys.forEach((v, n) => {
        if (typeof v !== "number") {
          lo.push(Number.NaN);
          hi.push(Number.NaN);
          loOpen.push(false);
          return;
        }
        const b = breaks[n]!;
        const k = b.indexOf(v);
        hi.push(v);
        if (t.keys[n]!.match === "upTo") {
          lo.push(k > 0 ? b[k - 1]! : -Infinity);
          loOpen.push(k > 0);
        } else {
          lo.push(v);
          loOpen.push(false);
        }
      });
      return { keys: r.keys, lo, hi, loOpen, values: r.values };
    }),
  };
}
