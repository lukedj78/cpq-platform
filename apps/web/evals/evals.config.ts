import { mkdirSync, writeFileSync } from "node:fs";
import { defineEvalConfig } from "eve/evals";
import type { EvalReporter } from "eve/evals/reporters";
import { DEFAULT_ANTHROPIC_MODEL } from "../agent/lib/model";
import { scoresOf } from "./regression/scores";

/** Writes the run's scores for evals/regression/compare.ts, under the model they belong to. */
const scores: EvalReporter = {
  onRunStart() {},
  onEvalComplete() {},
  onRunComplete({ results }) {
    const model =
      (process.env.EVE_MODEL === "anthropic" && (process.env.EVE_ANTHROPIC_MODEL || DEFAULT_ANTHROPIC_MODEL)) ||
      process.env.EVE_MODEL ||
      "default";
    mkdirSync(".eve", { recursive: true });
    writeFileSync(".eve/scores.json", JSON.stringify({ model, scores: scoresOf(results) }, null, 2));
  },
};

// eve's evals (F4.6, F4.9.7, F4.12.4) call a real model, so they run by hand, never in CI: `pnpm eval:eve` with
// EVE_MODEL set (agent/lib/model.ts), e.g. EVE_MODEL=anthropic with ANTHROPIC_API_KEY; `pnpm eval:eve:compare` then
// says what got worse. The engine and the documents grade the answers (evals/*/grade.ts): no model judges another.
export default defineEvalConfig({
  maxConcurrency: 2,
  timeoutMs: 180_000,
  reporters: [scores],
});
