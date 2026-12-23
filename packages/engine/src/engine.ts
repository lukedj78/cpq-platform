/**
 * Engine contract (master prompt §5.5). Pure functions: no I/O, no clock,
 * no randomness. Session state lives outside the engine.
 *
 *   compile(json)                     -> CompiledModel (Zod + compile)
 *   validateModel(cm)                 -> ModelDiagnostics (static analysis)
 *   evaluate(cm, selections)          -> Evaluation
 *   availableValues(cm, selections)   -> DomainMap
 *   price(...) in price.ts, describeVisual(...) in visual.ts
 */
import { type CExpr, type CompiledModel, compileModel, type Diagnostic, literalDomain } from "./compile.ts";
import { type AV, bitsOf, isSingleton, sameDomain, singletonValue } from "./domain.ts";
import { type Env, evalAV, evalB } from "./eval.ts";
import { narrowBool } from "./narrow.ts";
import { lookahead, newTrace, type PropagationResult, propagate, type Trace } from "./propagate.ts";
import { ExprSchema, ProductModelSchema, type Selections, type SelectionValue, textIn } from "./schema.ts";
import { migrateModel } from "./schema-migrations.ts";

export type { CompiledModel } from "./compile.ts";

export function compile(json: unknown): CompiledModel {
  const model = ProductModelSchema.parse(migrateModel(json).model);
  return compileModel(model);
}

/** What an expression yields: a yes/no, a number, one option, a set of options, or text. */
export type ExpressionType = "boolean" | "number" | "option" | "options" | "text";

export type ExpressionCheck = { ok: true; type: ExpressionType } | { ok: false; message: string };

const TYPE_NAMES = { bool: "boolean", num: "number", enum: "option", set: "options", str: "text" } as const;

/**
 * Type checker for one expression against a model (F1.2.2), for editors and eve: the same
 * rules the compiler applies to constraints, rules, formulas, prices and visuals. With `expect`,
 * an expression of another type is an error too. Pure: the model is left untouched.
 */
export function checkExpression(cm: CompiledModel, expr: unknown, expect?: ExpressionType): ExpressionCheck {
  const parsed = ExprSchema.safeParse(expr);
  if (!parsed.success) return { ok: false, message: "not a valid expression" };
  let ty: ExpressionType;
  try {
    ty = TYPE_NAMES[cm.compileExpr(parsed.data, "expression")[1]];
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : String(e) };
  }
  if (expect && ty !== expect) return { ok: false, message: `expected ${expect}, got ${ty}` };
  return { ok: true, type: ty };
}

// ---------------------------------------------------------------------------------------------
// Resolution: selections + propagation + defaults + visibility

/** user: selected; default: proposed by a default; forced: the only value left by the selections; derived: the only value left once defaults are applied. */
export type ValueSource = "user" | "default" | "forced" | "derived";

export interface Resolution {
  env: Env;
  ok: boolean;
  propagation: PropagationResult;
  trace: Trace;
  source: (ValueSource | undefined)[];
  hidden: boolean[];
  /** true / false / undefined (module toggle still open) */
  active: (boolean | undefined)[];
  selectionErrors: { attr: string; message: string }[];
  ignored: string[];
  rejectedDefaults: { source: string; attr: string }[];
  /** For each attribute set by a default, the rule (or `attribute:<id>`) whose default won (F1.3.2). */
  defaultedBy: (string | undefined)[];
  /** Domains after the user's selections only, before defaults: what the user may choose. */
  userEnv: Env;
}

export interface ResolveOptions {
  trace?: boolean;
  skipDefaults?: boolean;
  /** Singleton lookahead on finite attributes (default true). */
  lookahead?: boolean;
}

/** Propagation, then lookahead if enabled. */
function settle(
  cm: CompiledModel,
  env: Env,
  trace: Trace | undefined,
  seed: Iterable<number> | undefined,
  la: boolean,
): PropagationResult {
  const r = propagate(cm, env, { trace, seed });
  if (!r.ok || !la) return r;
  const l = lookahead(cm, env, { trace });
  return { ...l, revisions: r.revisions + l.revisions, truncated: r.truncated || l.truncated };
}

/** How many resolutions a model keeps: about what one click in the configurator asks for. */
const KEPT = 256;
const resolutions = new WeakMap<CompiledModel, Map<string, Resolution>>();

/** What a resolution depends on, besides the model; undefined for values no attribute can hold (they resolve afresh). */
function resolutionKey(selections: Selections, opts: ResolveOptions): string | undefined {
  const entries = Object.entries(selections);
  for (const [, v] of entries as [string, unknown][]) {
    const plain =
      typeof v === "string" ||
      typeof v === "boolean" ||
      (typeof v === "number" && Number.isFinite(v)) ||
      (Array.isArray(v) && v.every((x) => typeof x === "string"));
    if (!plain) return undefined;
  }
  entries.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
  return JSON.stringify([opts.skipDefaults ?? false, opts.lookahead ?? true, entries]);
}

/**
 * Selections resolved against a model. Same model and same selections, same result: the last ones are kept, because
 * one choice asks for the same few many times over (its state, its price, what every other option would change).
 * The result is shared: read it, never write to it. One with a trace is worked out each time, and kept without it.
 */
export function resolve(cm: CompiledModel, selections: Selections, opts: ResolveOptions = {}): Resolution {
  const key = resolutionKey(selections, opts);
  if (key === undefined) return resolveAfresh(cm, selections, opts);
  let kept = resolutions.get(cm);
  if (!kept) {
    kept = new Map();
    resolutions.set(cm, kept);
  }
  const known = opts.trace ? undefined : kept.get(key);
  // Taken out and put back: the oldest in the map is the one unused the longest.
  kept.delete(key);
  const res = known ?? resolveAfresh(cm, selections, opts);
  kept.set(key, opts.trace ? { ...res, trace: newTrace(cm.attrs.length) } : res);
  if (kept.size > KEPT) {
    const oldest = kept.keys().next().value;
    if (oldest !== undefined) kept.delete(oldest);
  }
  return res;
}

function resolveAfresh(cm: CompiledModel, selections: Selections, opts: ResolveOptions = {}): Resolution {
  const la = opts.lookahead ?? true;
  const n = cm.attrs.length;
  const env: Env = cm.attrs.map((a) => a.initial);
  const source: (ValueSource | undefined)[] = Array.from({ length: n }, () => undefined);
  const selectionErrors: Resolution["selectionErrors"] = [];
  const ignored: string[] = [];
  const trace = newTrace(n);

  // Apply selections in attribute order (never in object key order).
  const selectedIdx: number[] = [];
  for (const key of Object.keys(selections).sort()) {
    const i = cm.attrIndex.get(key);
    if (i === undefined) {
      selectionErrors.push({ attr: key, message: "unknown attribute" });
      continue;
    }
    selectedIdx.push(i);
  }
  selectedIdx.sort((a, b) => a - b);
  // Selections inside a module switched off by the user are ignored.
  const offToggles = new Set(
    cm.attrs.filter((a) => a.def.type === "boolean" && selections[a.def.id] === false).map((a) => a.i),
  );
  for (const i of selectedIdx) {
    const a = cm.attrs[i]!;
    if (a.guard >= 0 && offToggles.has(a.guard)) {
      ignored.push(a.def.id);
      continue;
    }
    const d = literalDomain(a, selections[a.def.id]);
    if (!d) {
      selectionErrors.push({
        attr: a.def.id,
        message: `value ${JSON.stringify(selections[a.def.id])} is outside the attribute domain`,
      });
      continue;
    }
    env[i] = d;
    source[i] = "user";
  }

  let propagation = settle(cm, env, opts.trace ? trace : undefined, undefined, la);
  const rejectedDefaults: Resolution["rejectedDefaults"] = [];
  const defaultedBy: Resolution["defaultedBy"] = Array.from({ length: n }, () => undefined);
  const userEnv = env.slice();

  // Defaults: highest priority first; each accepted default is propagated before the next.
  // Fast path: defaults with plain propagation, then one lookahead over the result; only if
  // that fails, redo them with lookahead after each default (exact but slower).
  if (propagation.ok && !opts.skipDefaults && cm.defaults.length) {
    const tryDefaults = (
      perDefaultLookahead: boolean,
    ): {
      env: Env;
      source: typeof source;
      by: (string | undefined)[];
      rejected: Resolution["rejectedDefaults"];
      revisions: number;
    } => {
      const e = env.slice();
      const src = source.slice();
      const by: (string | undefined)[] = Array.from({ length: n }, () => undefined);
      const rejected: Resolution["rejectedDefaults"] = [];
      let revisions = 0;
      const tried = new Set<number>(); // index into cm.defaults
      let changed = true;
      while (changed) {
        changed = false;
        for (let k = 0; k < cm.defaults.length; k++) {
          const d = cm.defaults[k]!;
          if (tried.has(k) || src[d.attr] !== undefined || isSingleton(e[d.attr]!)) continue;
          const w = evalB(d.when, e, cm);
          if (!(w.T && !w.F)) continue; // condition not (yet) certain
          tried.add(k);
          if (!contains(e[d.attr]!, d.value)) {
            rejected.push({ source: d.source, attr: cm.attrs[d.attr]!.def.id });
            continue;
          }
          const copy = e.slice();
          copy[d.attr] = d.value;
          const r = settle(cm, copy, undefined, cm.watchers[d.attr]!, perDefaultLookahead);
          revisions += r.revisions;
          if (!r.ok) {
            rejected.push({ source: d.source, attr: cm.attrs[d.attr]!.def.id });
            continue;
          }
          for (let i = 0; i < n; i++) e[i] = copy[i]!;
          src[d.attr] = "default";
          by[d.attr] = d.source;
          changed = true;
        }
      }
      return { env: e, source: src, by, rejected, revisions };
    };
    let out = tryDefaults(false);
    if (la && out.source.some((x, i) => x === "default" && source[i] === undefined)) {
      const check = out.env.slice();
      const l = lookahead(cm, check);
      out.revisions += l.revisions;
      if (l.ok) out.env = check;
      else out = tryDefaults(true);
    }
    for (let i = 0; i < n; i++) {
      env[i] = out.env[i]!;
      source[i] = out.source[i];
      defaultedBy[i] = out.by[i];
    }
    rejectedDefaults.push(...out.rejected);
    propagation = { ...propagation, revisions: propagation.revisions + out.revisions };
  }

  const active = cm.attrs.map((a) => {
    if (a.guard < 0) return true;
    const g = env[a.guard]!;
    return g.t === "b" ? (g.T && !g.F ? true : g.F && !g.T ? false : undefined) : undefined;
  });
  const hidden = Array.from({ length: n }, () => false);
  if (propagation.ok)
    for (const h of cm.hides) {
      const w = evalB(h.when, env, cm);
      if (w.T && !w.F) hidden[h.attr] = true;
    }
  if (propagation.ok)
    for (let i = 0; i < n; i++) {
      if (source[i] !== undefined) continue;
      if (isSingleton(userEnv[i]!)) source[i] = "forced";
      else if (isSingleton(env[i]!)) source[i] = "derived";
    }

  return {
    env,
    ok: propagation.ok && selectionErrors.length === 0,
    propagation,
    trace,
    source,
    hidden,
    active,
    selectionErrors,
    ignored,
    rejectedDefaults,
    defaultedBy,
    userEnv,
  };
}

function contains(d: AV, v: AV): boolean {
  if (d.t === "e" && v.t === "e") return (d.m & v.m) === v.m;
  if (d.t === "b" && v.t === "b") return (v.T ? d.T : true) && (v.F ? d.F : true);
  if (d.t === "n" && v.t === "n") return v.lo >= d.lo && v.hi <= d.hi;
  if (d.t === "m" && v.t === "m") return (d.must & ~v.must) === 0n && (v.may & ~d.may) === 0n;
  if (d.t === "s" && v.t === "s") return d.v === null || d.v === v.v;
  return false;
}

// ---------------------------------------------------------------------------------------------
// Explanations

export interface Explanation {
  /** "lookahead": excluded because no complete configuration follows, found by trying it. */
  kind: "constraint" | "rule" | "lookahead";
  id: string;
  /** In the model's own language; `messages` has every language the model wrote it in (F1.6.2). */
  message: string;
  messages?: Record<string, string>;
  /** Values in play: the decided attributes this constraint reads. */
  values: Record<string, SelectionValue>;
}

/** An explanation's message in `locale`, else in the model's own language (F1.6.2). */
export function explanationText(e: Pick<Explanation, "message" | "messages">, locale: string): string {
  return e.messages ? textIn(e.messages, locale) : e.message;
}

function explain(cm: CompiledModel, hardIdx: number, res: Pick<Resolution, "env" | "source">): Explanation {
  if (hardIdx < 0)
    return {
      kind: "lookahead",
      id: "lookahead",
      message: "Nessuna configurazione valida a partire da questo valore",
      values: {},
    };
  const c = cm.hard[hardIdx]!;
  return explainConstraint(cm, c, res);
}

function explainConstraint(
  cm: CompiledModel,
  c: { kind: "constraint" | "rule"; id: string; message: string; messages?: Record<string, string>; vars: number[] },
  res: Pick<Resolution, "env" | "source">,
): Explanation {
  const values: Record<string, SelectionValue> = {};
  for (const v of c.vars) {
    if (res.source[v] === undefined) continue;
    const x = singletonValue(res.env[v]!);
    if (x !== undefined) values[cm.attrs[v]!.def.id] = x;
  }
  return {
    kind: c.kind,
    id: c.id.replace(/\.\d+$/, ""),
    message: c.message,
    ...(c.messages ? { messages: c.messages } : {}),
    values,
  };
}

// ---------------------------------------------------------------------------------------------
// availableValues

export interface OptionState {
  id: string | boolean;
  allowed: boolean;
  because?: Explanation | "selected-other";
}

export interface AttributeState {
  id: string;
  type: string;
  active: boolean | "pending";
  hidden: boolean;
  value?: SelectionValue;
  source?: ValueSource;
  /** When source is "default": the rule whose default won, by priority then id (F1.3.2). */
  defaultFrom?: string;
  options?: OptionState[];
  range?: { min: number; max: number; minBecause?: Explanation; maxBecause?: Explanation };
  /** Values the user could switch a selection to (only with { alternatives: true }). */
  alternatives?: (string | boolean)[] | { min: number; max: number };
}

export interface DomainMap {
  consistent: boolean;
  conflict?: Explanation;
  selectionErrors: { attr: string; message: string }[];
  attributes: AttributeState[];
  stats: { revisions: number; truncated: boolean };
}

export function availableValues(
  cm: CompiledModel,
  selections: Selections,
  opts: { alternatives?: boolean; lookahead?: boolean } = {},
): DomainMap {
  const res = resolve(cm, selections, { trace: true, lookahead: opts.lookahead });
  const attributes = cm.attrs.map((a): AttributeState => {
    // Choices come from the user's selections only; defaults are proposals on top of them.
    const d = res.userEnv[a.i]!;
    const st: AttributeState = {
      id: a.def.id,
      type: a.def.type,
      active: res.active[a.i] === undefined ? "pending" : res.active[a.i]!,
      hidden: res.hidden[a.i]!,
    };
    const src = res.source[a.i];
    if (src) {
      st.source = src;
      if (src === "default" && res.defaultedBy[a.i]) st.defaultFrom = res.defaultedBy[a.i]!;
      const v = singletonValue(res.env[a.i]!);
      if (v !== undefined) st.value = v;
    }
    const why = (k: number | undefined) => (k === undefined ? undefined : explain(cm, k, res));
    const tv = res.trace.values[a.i];
    if (d.t === "e" || d.t === "m") {
      const init = a.initial as { opts: readonly string[] };
      const allowedMask = d.t === "e" ? d.m : d.may;
      st.options = init.opts.map((o, b) => {
        const allowed = (allowedMask & (1n << BigInt(b))) !== 0n;
        if (allowed) return { id: o, allowed };
        const k = tv?.get(b);
        return { id: o, allowed, because: k !== undefined ? why(k)! : "selected-other" };
      });
    } else if (d.t === "b") {
      st.options = [true, false].map((o) => {
        const allowed = o ? d.T : d.F;
        if (allowed) return { id: o, allowed };
        const k = tv?.get(o ? 1 : 0);
        return { id: o, allowed, because: k !== undefined ? why(k)! : "selected-other" };
      });
    } else if (d.t === "n") {
      st.range = { min: d.lo, max: d.hi };
      const lo = why(res.trace.lo[a.i]);
      const hi = why(res.trace.hi[a.i]);
      if (lo) st.range.minBecause = lo;
      if (hi) st.range.maxBecause = hi;
    }
    return st;
  });

  if (opts.alternatives && res.ok) {
    // For each decided-by-user attribute: what could it be switched to, keeping the others?
    for (const a of cm.attrs) {
      if (res.source[a.i] !== "user") continue;
      const rest: Selections = { ...selections };
      delete rest[a.def.id];
      const r = resolve(cm, rest, { skipDefaults: true, lookahead: opts.lookahead });
      const d = r.env[a.i]!;
      const st = attributes[a.i]!;
      if (d.t === "e") st.alternatives = bitsOf(d.m).map((b) => d.opts[b]!);
      else if (d.t === "b") st.alternatives = [...(d.T ? [true] : []), ...(d.F ? [false] : [])];
      else if (d.t === "n") st.alternatives = { min: d.lo, max: d.hi };
    }
  }

  const out: DomainMap = {
    consistent: res.ok,
    selectionErrors: res.selectionErrors,
    attributes,
    stats: { revisions: res.propagation.revisions, truncated: res.propagation.truncated },
  };
  if (!res.propagation.ok && res.propagation.failedAt !== undefined)
    out.conflict = explain(cm, res.propagation.failedAt, res);
  return out;
}

// ---------------------------------------------------------------------------------------------
// evaluate

export type Status = "valid" | "incomplete" | "invalid" | "validWithWarnings";

export interface Evaluation {
  status: Status;
  violations: Explanation[];
  warnings: Explanation[];
  missing: string[];
  selectionErrors: { attr: string; message: string }[];
  ignoredSelections: string[];
  /** Every decided value (user, default, forced) and every determined formula. */
  values: Record<string, SelectionValue>;
  formulas: Record<string, number | { min: number; max: number }>;
  repairs?: { drop: string[] }[];
}

export function evaluate(cm: CompiledModel, selections: Selections, opts: { lookahead?: boolean } = {}): Evaluation {
  const res = resolve(cm, selections, { trace: false, lookahead: opts.lookahead });
  const violations: Explanation[] = [];
  const warnings: Explanation[] = [];
  const missing: string[] = [];
  if (!res.propagation.ok && res.propagation.failedAt !== undefined)
    violations.push(explain(cm, res.propagation.failedAt, res));
  if (res.propagation.ok) {
    for (const c of cm.soft) {
      const v = evalB(c.expr, res.env, cm);
      if (!v.T) warnings.push(explainConstraint(cm, c, res));
    }
    for (const a of cm.attrs) {
      const act = res.active[a.i];
      if (act === false || res.hidden[a.i] || !a.required) continue;
      if (act === undefined) continue; // the toggle itself is reported
      if (!isSingleton(res.env[a.i]!)) missing.push(a.def.id);
    }
  }
  const values: Record<string, SelectionValue> = {};
  const formulas: Evaluation["formulas"] = {};
  if (res.propagation.ok) {
    for (const a of cm.attrs) {
      if (res.active[a.i] === false) continue;
      const v = singletonValue(res.env[a.i]!);
      if (v !== undefined && res.source[a.i]) values[a.def.id] = v;
    }
    // Canonical output order (by id, code-point compare) so the result never depends on
    // the order in which the modeler declared the formulas.
    const byId = cm.formulas.map((f) => f.id).sort((x, y) => (x < y ? -1 : x > y ? 1 : 0));
    for (const id of byId) {
      const v = evalFormula(cm, id, res.env);
      if (v && v.lo <= v.hi) formulas[id] = v.lo === v.hi ? v.lo : { min: v.lo, max: v.hi };
    }
  }
  const invalid = violations.length > 0 || res.selectionErrors.length > 0;
  const status: Status = invalid
    ? "invalid"
    : missing.length > 0
      ? "incomplete"
      : warnings.length > 0
        ? "validWithWarnings"
        : "valid";
  const out: Evaluation = {
    status,
    violations,
    warnings,
    missing,
    selectionErrors: [...res.selectionErrors],
    ignoredSelections: [...res.ignored],
    values,
    formulas,
  };
  if (!res.propagation.ok) out.repairs = suggestRepairs(cm, selections);
  return out;
}

function evalFormula(cm: CompiledModel, id: string, env: Env) {
  const i = cm.formulaIndex.get(id);
  if (i === undefined) return undefined;
  const v = evalAV(cm.formulas[i]!.expr, env, cm);
  return v.t === "n" ? v : undefined;
}

/**
 * Repair (master prompt §5.3 question 3): smallest sets of user selections to
 * drop so that propagation succeeds again. Tries single drops, then pairs (≤ 20 selections).
 */
export function suggestRepairs(cm: CompiledModel, selections: Selections, limit = 5): { drop: string[] }[] {
  const keys = Object.keys(selections)
    .filter((k) => cm.attrIndex.has(k))
    .sort((a, b) => cm.attrIndex.get(a)! - cm.attrIndex.get(b)!);
  const okWithout = (drop: string[]) => {
    const s: Selections = {};
    for (const k of keys) if (!drop.includes(k)) s[k] = selections[k]!;
    return resolve(cm, s, { skipDefaults: true }).ok;
  };
  const out: { drop: string[] }[] = [];
  for (const k of keys) if (okWithout([k])) out.push({ drop: [k] });
  if (out.length === 0 && keys.length <= 20)
    for (let i = 0; i < keys.length && out.length < limit; i++)
      for (let j = i + 1; j < keys.length && out.length < limit; j++)
        if (okWithout([keys[i]!, keys[j]!])) out.push({ drop: [keys[i]!, keys[j]!] });
  return out.slice(0, limit);
}

/**
 * The options worth asking about, for each choice among options (F3.10.13): those the choices asked before it leave
 * open. Picked PVC, only the PVC profiles; picked a fixed window, one way of opening, so nothing to ask.
 *
 * Only choices among options count, made or proposed: a measure can still be changed to fit, and a later choice gives
 * way to an earlier one, so what they rule out is still offered (`previewChoice` says what would change). The order is
 * the one the questions are asked in: the attributes outside any module, then module by module.
 */
export function offeredOptions(cm: CompiledModel, selections: Selections): Record<string, (string | boolean)[]> {
  const order = new Map(cm.model.modules.map((m, i) => [m.id, i + 1]));
  const asked = [...cm.attrs].sort(
    (a, b) => (order.get(a.def.module ?? "") ?? 0) - (order.get(b.def.module ?? "") ?? 0) || a.i - b.i,
  );
  const now = resolve(cm, selections);
  const out: Record<string, (string | boolean)[]> = {};
  const before: Selections = {};
  for (const a of asked) {
    const type = a.def.type;
    if (type !== "enum" && type !== "multiEnum" && type !== "boolean") continue;
    const r = resolve(cm, before, { skipDefaults: true });
    // Earlier choices at odds with each other rule nothing out here: the clash is shown where it is.
    const d = r.ok ? r.env[a.i]! : a.initial;
    if (d.t === "e") out[a.def.id] = bitsOf(d.m).map((b) => d.opts[b]!);
    else if (d.t === "m") out[a.def.id] = bitsOf(d.may).map((b) => d.opts[b]!);
    else if (d.t === "b") out[a.def.id] = [...(d.T ? [true] : []), ...(d.F ? [false] : [])];
    const v = singletonValue(now.env[a.i]!);
    if (v !== undefined && (now.source[a.i] === "user" || now.source[a.i] === "default")) before[a.def.id] = v;
  }
  return out;
}

export interface ChoiceChange {
  attr: string;
  /** Undefined: not decided. */
  from?: SelectionValue;
  to?: SelectionValue;
}

export interface ChoicePreview {
  /** The selections with the choice in, and what stood in its way moved or let go. */
  selections: Selections;
  /** The values that had to give way, chosen or proposed, in model order; empty when the choice fits as it is. */
  gaveWay: string[];
  /** Every shown value that differs from before, the choice itself first, then in model order. */
  changes: ChoiceChange[];
  /** What the choice clashed with. */
  because?: Explanation;
}

/**
 * What making a choice would change (F3.10.10). When it clashes with other selections, the fewest of them give
 * way (one, else two): a number moves to the nearest value it may still have, anything else goes back to what the
 * model proposes. Among sets as small, the one that leaves less to choose wins, then the model's order: same input,
 * same answer. `null` when the choice can't be made even so. Nothing is applied: the caller decides.
 */
export function previewChoice(
  cm: CompiledModel,
  selections: Selections,
  attr: string,
  value: SelectionValue,
): ChoicePreview | null {
  if (!cm.attrIndex.has(attr)) return null;
  const wanted: Selections = { ...selections, [attr]: value };
  const direct = resolve(cm, wanted, { skipDefaults: true });
  const before = resolve(cm, selections);
  /** `next` with number `k` at the value nearest to `old` it may still have, when there is one. */
  const nearest = (next: Selections, k: string, old: number): Selections => {
    const d = resolve(cm, next, { skipDefaults: true }).env[cm.attrIndex.get(k)!]!;
    if (d.t !== "n") return next;
    const moved = { ...next, [k]: Math.min(Math.max(old, d.lo), d.hi) };
    return resolve(cm, moved, { skipDefaults: true }).ok ? moved : next;
  };
  /** Numbers the model proposed and no longer can (the proposal is past the new limits) move too. */
  const keepProposed = (start: Selections): { next: Selections; moved: string[] } => {
    let next = start;
    const moved: string[] = [];
    for (const a of cm.attrs) {
      const old = before.source[a.i] === "default" ? singletonValue(before.env[a.i]!) : undefined;
      if (typeof old !== "number" || a.def.id === attr) continue;
      const now = resolve(cm, next);
      if (now.source[a.i] !== undefined || now.active[a.i] === false || now.hidden[a.i]) continue;
      const to = nearest(next, a.def.id, old);
      if (to !== next) moved.push(a.def.id);
      next = to;
    }
    return { next, moved };
  };
  const inOrder = (ids: string[]) => ids.sort((a, b) => cm.attrIndex.get(a)! - cm.attrIndex.get(b)!);
  if (direct.ok) {
    const { next, moved } = keepProposed(wanted);
    const out: ChoicePreview = {
      selections: next,
      gaveWay: moved,
      changes: changesBetween(cm, selections, next, attr),
    };
    // The proposal clashes as a choice would: what stood in its way is said the same.
    const held = moved.length
      ? resolve(cm, { ...wanted, ...pick(before, cm, moved) }, { skipDefaults: true })
      : undefined;
    if (held?.propagation.failedAt !== undefined) out.because = explain(cm, held.propagation.failedAt, held);
    return out;
  }

  const others = Object.keys(selections)
    .filter((k) => k !== attr && cm.attrIndex.has(k))
    .sort((a, b) => cm.attrIndex.get(a)! - cm.attrIndex.get(b)!);
  const attempt = (drop: string[]): { selections: Selections; drop: string[]; missing: number } | null => {
    let next: Selections = { ...wanted };
    for (const k of drop) delete next[k];
    if (!resolve(cm, next, { skipDefaults: true }).ok) return null;
    for (const k of drop) {
      const old = selections[k];
      if (typeof old === "number") next = nearest(next, k, old);
    }
    const kept = keepProposed(next);
    return {
      selections: kept.next,
      drop: inOrder([...drop, ...kept.moved]),
      missing: evaluate(cm, kept.next).missing.length,
    };
  };
  const best = (sets: string[][]) => {
    let found: ReturnType<typeof attempt> = null;
    for (const s of sets) {
      const a = attempt(s);
      if (a && (!found || a.missing < found.missing)) found = a;
    }
    return found;
  };
  const singles = others.map((k) => [k]);
  const found =
    best(singles) ??
    (others.length <= 20 ? best(others.flatMap((a, i) => others.slice(i + 1).map((b) => [a, b]))) : null);
  if (!found) return null;
  const out: ChoicePreview = {
    selections: found.selections,
    gaveWay: found.drop,
    changes: changesBetween(cm, selections, found.selections, attr),
  };
  if (direct.propagation.failedAt !== undefined) out.because = explain(cm, direct.propagation.failedAt, direct);
  return out;
}

/** The decided values of `ids`. */
function pick(res: Resolution, cm: CompiledModel, ids: string[]): Selections {
  const out: Selections = {};
  for (const id of ids) {
    const v = singletonValue(res.env[cm.attrIndex.get(id)!]!);
    if (v !== undefined) out[id] = v;
  }
  return out;
}

/** The shown values that differ between two sets of selections: `first`, then in model order. */
function changesBetween(cm: CompiledModel, before: Selections, after: Selections, first: string): ChoiceChange[] {
  const read = (s: Selections) => {
    const r = resolve(cm, s);
    return cm.attrs.map((a) =>
      r.active[a.i] === false || r.hidden[a.i] || r.source[a.i] === undefined ? undefined : singletonValue(r.env[a.i]!),
    );
  };
  const was = read(before);
  const is = read(after);
  const out: ChoiceChange[] = [];
  for (const a of cm.attrs) {
    const from = was[a.i];
    const to = is[a.i];
    if (JSON.stringify(from) === JSON.stringify(to)) continue;
    const change: ChoiceChange = { attr: a.def.id };
    if (from !== undefined) change.from = from;
    if (to !== undefined) change.to = to;
    if (a.def.id === first) out.unshift(change);
    else out.push(change);
  }
  return out;
}

// ---------------------------------------------------------------------------------------------
// validateModel: static analysis at publication

export interface ModelDiagnostics {
  ok: boolean;
  diagnostics: Diagnostic[];
}

export function validateModel(cm: CompiledModel): ModelDiagnostics {
  const diagnostics = [...cm.diagnostics];
  if (diagnostics.some((d) => d.level === "error")) return { ok: false, diagnostics };
  // Contradictions: the empty configuration already fails.
  const res = resolve(cm, {}, { skipDefaults: true });
  if (!res.propagation.ok) {
    const c = cm.hard[res.propagation.failedAt!]!;
    diagnostics.push({
      level: "error",
      code: "contradiction",
      message: `no configuration satisfies the model; detected at ${c.kind} ${c.id}`,
      where: c.id,
    });
    return { ok: false, diagnostics };
  }
  for (const a of cm.attrs) {
    const d = res.env[a.i]!;
    const lost =
      d.t === "e" && a.initial.t === "e"
        ? bitsOf(a.initial.m & ~d.m).map((b) => a.initial.t === "e" && a.initial.opts[b])
        : d.t === "b" && a.initial.t === "b"
          ? [...(!d.T ? ["true"] : []), ...(!d.F ? ["false"] : [])]
          : [];
    if (lost.length)
      diagnostics.push({
        level: "warning",
        code: "dead_option",
        message: `options never selectable: ${lost.join(", ")}`,
        where: a.def.id,
        names: lost.map(String),
      });
  }
  // Unreachable rules: their condition can never be true in a valid configuration, either
  // outright or because assuming it leaves the model with no solution (F1.3.3).
  const holds = (when: CExpr): boolean => {
    const env = res.env.slice();
    return narrowBool(when, true, env, cm) && propagate(cm, env).ok;
  };
  const ruleOf = (id: string) => id.split(".")[0]!;
  const ruleConstraints = cm.hard.filter((c) => c.kind === "rule" && c.expr.k === "implies");
  const reachable = new Set<string>();
  for (const r of cm.model.rules) {
    const own = ruleConstraints.filter((c) => ruleOf(c.id) === r.id);
    for (const c of own) {
      if (c.expr.k !== "implies") continue;
      if (evalB(c.expr.a, res.env, cm).T && holds(c.expr.a)) reachable.add(c.id);
      else
        diagnostics.push({
          level: "warning",
          code: "unreachable_rule",
          message: `rule ${r.id} can never fire`,
          where: r.id,
        });
    }
  }
  for (const h of cm.hides)
    if (!evalB(h.when, res.env, cm).T || !holds(h.when))
      diagnostics.push({
        level: "warning",
        code: "unreachable_rule",
        message: `rule ${h.ruleId} can never hide ${cm.attrs[h.attr]!.def.id}`,
        where: h.ruleId,
      });
  // Contradicting rules: two rules that can apply together but ask for incompatible values
  // of the same attribute (one requires what the other excludes).
  const targetOf = (c: CExpr): number => (c.k === "not" ? targetOf(c.a) : c.k === "in" || c.k === "attr" ? c.i : -1);
  const live = ruleConstraints.filter((c) => reachable.has(c.id));
  for (let x = 0; x < live.length; x++) {
    for (let y = x + 1; y < live.length; y++) {
      const a = live[x]!;
      const b = live[y]!;
      if (a.expr.k !== "implies" || b.expr.k !== "implies" || ruleOf(a.id) === ruleOf(b.id)) continue;
      if (targetOf(a.expr.b) !== targetOf(b.expr.b)) continue;
      const env = res.env.slice();
      if (!narrowBool(a.expr.a, true, env, cm) || !narrowBool(b.expr.a, true, env, cm)) continue;
      if (narrowBool(a.expr.b, true, env, cm) && narrowBool(b.expr.b, true, env, cm)) continue;
      diagnostics.push({
        level: "warning",
        code: "conflicting_rules",
        message: `rules ${ruleOf(a.id)} and ${ruleOf(b.id)} contradict each other when both apply`,
        where: ruleOf(a.id),
        related: [ruleOf(b.id)],
      });
    }
  }
  for (const d of cm.defaults) {
    if (!evalB(d.when, res.env, cm).T)
      diagnostics.push({
        level: "warning",
        code: "unreachable_rule",
        message: `default from ${d.source} can never apply`,
        where: d.source,
      });
  }
  for (const c of cm.soft)
    if (!evalB(c.expr, res.env, cm).T)
      diagnostics.push({
        level: "warning",
        code: "always_violated",
        message: `soft constraint is always violated`,
        where: c.id,
      });
  // Defaults of equal priority on the same attribute that can apply together and propose
  // different values: the engine picks by id, deterministically, but the modeler should say (F1.3.2).
  for (let x = 0; x < cm.defaults.length; x++) {
    for (let y = x + 1; y < cm.defaults.length; y++) {
      const a = cm.defaults[x]!;
      const b = cm.defaults[y]!;
      if (a.attr !== b.attr || a.priority !== b.priority || a.source === b.source || sameDomain(a.value, b.value))
        continue;
      const env = res.env.slice();
      if (!narrowBool(a.when, true, env, cm) || !narrowBool(b.when, true, env, cm)) continue;
      // cm.defaults is sorted by priority, then source: `a` is the one that wins.
      diagnostics.push({
        level: "warning",
        code: "ambiguous_defaults",
        message: `${a.source} and ${b.source} propose different defaults for ${cm.attrs[a.attr]!.def.id} with the same priority; ${a.source} wins by id`,
        where: b.source,
        related: [a.source],
      });
    }
  }
  const seen = new Set<string>();
  return {
    ok: !diagnostics.some((d) => d.level === "error"),
    diagnostics: diagnostics.filter((d) => {
      const k = `${d.code}|${d.where}|${d.related ?? ""}`;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    }),
  };
}
