import { describe, expect, it } from "vitest";
import { loadFrozen, outcome } from "./regression/frozen.ts";

/** See test/regression/frozen.ts: a failure here means the engine changed what a saved model gives. */
describe("regression on frozen models", () => {
  const frozen = loadFrozen();
  it("has frozen models to check", () => {
    expect(frozen.length).toBeGreaterThan(0);
  });
  for (const f of frozen)
    it(`${f.id}: every saved case gives the same result`, () => {
      for (const c of f.cases) expect(outcome(f.document, c.selections)).toEqual(c.expected);
    });
});
