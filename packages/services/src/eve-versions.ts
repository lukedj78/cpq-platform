/**
 * eve's versions (board P24 «Versione di eve»): which model eve runs, by a name the console shows. A new model or a
 * new way of working is a new version here; the platform's owner chooses it, after its evaluation. And what a model
 * call costs when the provider does not say (F4.1.5): Anthropic's API reports tokens only, the AI Gateway reports the
 * cost itself.
 */
export interface EveVersion {
  key: string;
  /** The Anthropic model, for an organization's own key (apps/web/agent/lib/model.ts). */
  model: string;
  modelName: string;
  /** The day its evaluation passed (F4.6), as YYYY-MM-DD; null until one has. */
  evaluatedAt: string | null;
}

export const eveVersions = [
  { key: "2026.12", model: "claude-sonnet-5-6", modelName: "Claude Sonnet 5.6", evaluatedAt: null },
] as const satisfies readonly EveVersion[];
export type EveVersionKey = (typeof eveVersions)[number]["key"];

export const eveVersion = (key: string): EveVersion => eveVersions.find((v) => v.key === key) ?? eveVersions[0];

/** US dollars per million tokens: new input, output, cache read, cache write (five minutes, 1.25 times the input). */
interface Price {
  input: number;
  output: number;
  cacheRead: number;
  cacheWrite: number;
}

/** Anthropic's list prices on 2026-12-26 (https://claude.com/pricing). */
const prices: Record<string, Price> = {
  "claude-sonnet-5-6": { input: 2, output: 10, cacheRead: 0.1, cacheWrite: 2.5 },
  "claude-opus-5-6": { input: 4, output: 20, cacheRead: 0.2, cacheWrite: 5 },
};
/** A model with no price here counts as the dearest one: a budget may stop early, never late. */
const dearest: Price = { input: 8, output: 40, cacheRead: 0.8, cacheWrite: 10 };

export interface CallTokens {
  /** Every input token, cache reads and writes included, as eve reports them. */
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens: number;
  cacheWriteTokens: number;
}

/** What a model call costs at list price, in millionths of a dollar. */
export function listCostMicros(model: string, t: CallTokens): number {
  const p = prices[model] ?? dearest;
  const fresh = Math.max(0, t.inputTokens - t.cacheReadTokens - t.cacheWriteTokens);
  return Math.round(
    fresh * p.input + t.outputTokens * p.output + t.cacheReadTokens * p.cacheRead + t.cacheWriteTokens * p.cacheWrite,
  );
}
