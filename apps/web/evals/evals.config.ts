import { defineEvalConfig } from "eve/evals";

// eve's evals (F4.12.4) call a real model, so they run by hand, never in CI: `pnpm eval:eve` with EVE_MODEL set
// (agent/lib/model.ts), e.g. EVE_MODEL=anthropic with ANTHROPIC_API_KEY. The engine grades the answers
// (evals/edits/grade.ts): no model judges another.
export default defineEvalConfig({
  maxConcurrency: 2,
  timeoutMs: 180_000,
});
