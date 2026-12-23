import { simulateReadableStream } from "ai";
import { MockLanguageModelV4 } from "ai/test";
import type { EveLanguageModel } from "eve";

/**
 * Which model eve talks to, chosen by the environment and nowhere else (ADR 0002, ADR 0006).
 *
 * The provider is one decision for the whole agent: where the model runs decides where the customers' documents
 * go. Until it is made, only the stand-in below works, so nothing can reach a model by accident.
 *
 * - `EVE_MODEL=fake`: a stand-in that answers without calling anyone, for tests and local work.
 */
export interface AgentModel {
  model: EveLanguageModel;
  /** Set for a model instance: eve plans compaction with it and does not start without it. */
  contextWindowTokens?: number;
}

export function agentModel(env: Record<string, string | undefined>): AgentModel {
  const choice = env.EVE_MODEL ?? "";
  if (choice === "fake") return { model: fakeModel(), contextWindowTokens: 64_000 };
  throw new Error(`EVE_MODEL is not set to a known model (got "${choice}"): eve stays off until it is chosen.`);
}

/** The stand-in's one answer. */
export const FAKE_REPLY = "Sono eve, l'assistente di configurazione. Il motore decide, io propongo.";

/** A model that always answers {@link FAKE_REPLY}, streaming it as a real provider would. */
export function fakeModel(): EveLanguageModel {
  const usage = {
    inputTokens: { total: 10, noCache: 10, cacheRead: 0, cacheWrite: 0 },
    outputTokens: { total: 12, text: 12, reasoning: 0 },
  };
  return new MockLanguageModelV4({
    provider: "cpq-fake",
    modelId: "fake",
    doGenerate: async () => ({
      content: [{ type: "text", text: FAKE_REPLY }],
      finishReason: { unified: "stop", raw: undefined },
      usage,
      warnings: [],
    }),
    doStream: async () => ({
      stream: simulateReadableStream({
        chunks: [
          { type: "stream-start", warnings: [] },
          { type: "text-start", id: "t" },
          { type: "text-delta", id: "t", delta: FAKE_REPLY },
          { type: "text-end", id: "t" },
          { type: "finish", finishReason: { unified: "stop", raw: undefined }, usage },
        ],
      }),
    }),
  });
}
