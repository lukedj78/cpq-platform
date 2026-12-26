// Compares .eve/scores.json, which a run of the evals writes, with evals/baseline.json (F4.6.4).
//   node evals/regression/compare.ts            fails when an eval got worse
//   node evals/regression/compare.ts --accept   takes this run as the one to compare the next with
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { type Baseline, regressions, type Scores } from "./scores.ts";

const baselineFile = new URL("../baseline.json", import.meta.url);
const run = JSON.parse(readFileSync(new URL("../../.eve/scores.json", import.meta.url), "utf8")) as {
  model: string;
  scores: Scores;
};
const baseline = (existsSync(baselineFile) ? JSON.parse(readFileSync(baselineFile, "utf8")) : {}) as Baseline;
const before = baseline[run.model];

if (process.argv.includes("--accept")) {
  writeFileSync(baselineFile, `${JSON.stringify({ ...baseline, [run.model]: run.scores }, null, 2)}\n`);
  console.log(`${run.model}: ${Object.keys(run.scores).length} scores accepted`);
} else if (!before) {
  console.log(`${run.model}: nothing to compare with yet. Accept this run with --accept.`);
} else {
  const worse = regressions(before, run.scores);
  for (const { id, was, is } of worse) console.log(`worse: ${id} ${was} -> ${is}`);
  console.log(`${run.model}: ${worse.length} of ${Object.keys(before).length} evals got worse`);
  process.exitCode = worse.length > 0 ? 1 : 0;
}
