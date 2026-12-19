/**
 * Test Studio (Fetta A step 4): a test case is a selection and what the engine must answer.
 * Pure: the date comes from the caller, so a run is reproducible.
 */
import { z } from "zod";
import type { DraftDocument } from "./commands.ts";
import { compile, evaluate, type Status } from "./engine.ts";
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
