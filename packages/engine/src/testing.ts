/**
 * Test Studio (Fetta A step 4): a test case is a selection and what the engine must answer.
 * Pure: the date comes from the caller, so a run is reproducible.
 */
import { z } from "zod";
import type { DraftDocument } from "./commands.ts";
import { compile, evaluate, resolve, type Status } from "./engine.ts";
import { evalB } from "./eval.ts";
import { price } from "./price.ts";
import type { Selections } from "./schema.ts";

const value = z.union([z.boolean(), z.number(), z.string(), z.array(z.string())]);

export const TestExpectationSchema = z.object({
  status: z.enum(["valid", "incomplete", "invalid", "validWithWarnings"]).optional(),
  /** Values the configuration must hold (selected, forced or defaulted). */
  values: z.record(z.string(), value).optional(),
  /** Gross total in minor units, as a decimal string. */
  gross: z
    .string()
    .regex(/^-?\d+$/)
    .optional(),
});
export type TestExpectation = z.infer<typeof TestExpectationSchema>;

/** A set of choices as the browser sends them: attribute id → value. */
export const SelectionsSchema = z.record(z.string(), value);

export const TestCaseSchema = z.object({
  name: z.string().min(1),
  selections: SelectionsSchema,
  expectation: TestExpectationSchema,
});
export type TestCase = z.infer<typeof TestCaseSchema>;

export interface TestFailure {
  field: "status" | "values" | "gross" | "model";
  expected: unknown;
  actual: unknown;
}
export interface TestResult {
  passed: boolean;
  status?: Status;
  failures: TestFailure[];
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

export function runTestCase(doc: DraftDocument, tc: TestCase, date: string): TestResult {
  let cm: ReturnType<typeof compile>;
  try {
    cm = compile(doc.model);
  } catch (e) {
    return { passed: false, failures: [{ field: "model", expected: "a valid model", actual: String(e) }] };
  }
  const ev = evaluate(cm, tc.selections as Selections);
  const failures: TestFailure[] = [];
  const x = tc.expectation;
  if (x.status && x.status !== ev.status) failures.push({ field: "status", expected: x.status, actual: ev.status });
  for (const [k, v] of Object.entries(x.values ?? {}))
    if (!same(ev.values[k], v)) failures.push({ field: "values", expected: { [k]: v }, actual: { [k]: ev.values[k] } });
  if (x.gross !== undefined) {
    const p = price(cm, doc.priceLists, tc.selections as Selections, { date });
    const actual = p.ok ? p.gross : p.reason;
    if (actual !== x.gross) failures.push({ field: "gross", expected: x.gross, actual });
  }
  return { passed: failures.length === 0, status: ev.status, failures };
}

/** One line of a simulation's log (board E4): a rule or constraint and what the engine made of it. */
export interface SimulationStep {
  kind: "rule" | "constraint";
  id: string;
  /** holds: true on the configuration; violated: false (or the one that emptied a domain); open: not decided yet. */
  state: "holds" | "violated" | "open";
  /** A warning, not a hard limit. */
  soft: boolean;
  message: string;
  messages?: Record<string, string>;
}

export interface Simulation {
  status: Status;
  /** The hard constraints the configuration breaks. */
  violations: number;
  /** Gross total in minor units, only on a valid configuration that has a price list. */
  gross: string | null;
  currency: string | null;
  steps: SimulationStep[];
  /** Every formula the configuration determines, by id. */
  formulas: { id: string; value: number | { min: number; max: number } }[];
}

/**
 * Test Studio's simulation (board E4): any selection on the draft, and what the engine decided, step by step.
 * Pure and deterministic: steps in the compiled order (by id), the date from the caller.
 */
export function simulate(doc: DraftDocument, selections: Selections, date: string): Simulation {
  const cm = compile(doc.model);
  const ev = evaluate(cm, selections);
  const res = resolve(cm, selections);
  const failed = res.propagation.ok ? undefined : res.propagation.failedAt;
  const steps: SimulationStep[] = [];
  const seen = new Set<string>();
  for (const [soft, list] of [
    [false, cm.hard],
    [true, cm.soft],
  ] as const)
    for (const c of list) {
      const id = c.id.replace(/\.\d+$/, "");
      if (seen.has(id)) continue;
      seen.add(id);
      const b = evalB(c.expr, res.env, cm);
      const state = (!soft && failed === c.idx) || (!b.T && b.F) ? "violated" : b.T && !b.F ? "holds" : "open";
      steps.push({
        kind: c.kind === "rule" ? "rule" : "constraint",
        id,
        state,
        soft,
        message: c.message,
        ...(c.messages ? { messages: c.messages } : {}),
      });
    }
  const p =
    ev.status === "valid" || ev.status === "validWithWarnings" ? price(cm, doc.priceLists, selections, { date }) : null;
  return {
    status: ev.status,
    violations: ev.violations.length,
    gross: p?.ok ? p.gross : null,
    currency: p?.ok ? p.currency : null,
    steps,
    formulas: Object.entries(ev.formulas).map(([id, value]) => ({ id, value })),
  };
}
