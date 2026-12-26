/**
 * F4.6.4: how a run of the evals compares with the last one a person accepted for the same model. A change of the
 * instructions, of a tool or of the model runs the evals again; what got worse is named, and the run fails.
 */

/** Each eval's score, 0 to 1: the share of its assertions that held, over every attempt. */
export type Scores = Record<string, number>;
/** The accepted scores, by model. */
export type Baseline = Record<string, Scores>;

export interface Outcome {
  id: string;
  assertions: readonly { passed?: boolean; score?: number }[];
  error?: string;
}

export function scoresOf(results: readonly Outcome[]): Scores {
  const all = new Map<string, number[]>();
  for (const { id, assertions, error } of results) {
    const each = error || assertions.length === 0 ? [0] : assertions.map((a) => a.score ?? (a.passed ? 1 : 0));
    all.set(id, [...(all.get(id) ?? []), each.reduce((x, y) => x + y, 0) / each.length]);
  }
  return Object.fromEntries(
    [...all].map(([id, xs]) => [id, Number((xs.reduce((x, y) => x + y, 0) / xs.length).toFixed(3))]),
  );
}

/** What got worse by more than chance moves it, or was measured before and is not now. */
export function regressions(before: Scores, now: Scores, tolerance = 0.05): { id: string; was: number; is: number }[] {
  return Object.entries(before)
    .map(([id, was]) => ({ id, was, is: now[id] ?? 0 }))
    .filter(({ was, is }) => is < was - tolerance);
}
