import { simulateReadableStream } from "ai";
import { MockLanguageModelV4 } from "ai/test";
import type { EveLanguageModel } from "eve";

/**
 * Which model eve talks to, chosen by the environment and nowhere else (ADR 0002, ADR 0006).
 *
 * The provider is one decision for the whole agent: where the model runs decides where the customers' documents
 * go. Nothing reaches a model unless the environment names one, so an unset or mistyped value keeps eve off.
 *
 * - `EVE_MODEL=fake`: a stand-in that answers without calling anyone, for tests and local work.
 * - `EVE_MODEL=gateway:<provider>/<model>` (e.g. `gateway:anthropic/claude-sonnet-5.5`): that model through Vercel's
 *   AI Gateway, which signs in with the deployment's own token, so no key is stored. A prototype choice, for test data
 *   only: ADR 0006 records when it is reviewed.
 */
export interface AgentModel {
  /** A stand-in model, or an AI Gateway model id that eve resolves itself. */
  model: EveLanguageModel | string;
  /** Set for a model instance: eve plans compaction with it and does not start without it. */
  contextWindowTokens?: number;
}

export function agentModel(env: Record<string, string | undefined>): AgentModel {
  const choice = env.EVE_MODEL ?? "";
  if (choice === "fake") return { model: fakeModel(), contextWindowTokens: 64_000 };
  const gateway = /^gateway:([a-z0-9-]+\/[a-z0-9.-]+)$/.exec(choice)?.[1];
  // eve hands a model id string to AI Gateway and knows that model's context window itself.
  if (gateway) return { model: gateway };
  throw new Error(`EVE_MODEL is not set to a known model (got "${choice}"): eve stays off until it is chosen.`);
}

/** The stand-in's answer to anything that is not a tool request. */
export const FAKE_REPLY = "Sono eve, l'assistente di configurazione. Il motore decide, io propongo.";

type Prompt = { role: string; content: unknown }[];
type StreamPart =
  Awaited<ReturnType<MockLanguageModelV4["doStream"]>>["stream"] extends ReadableStream<infer T> ? T : never;
type Part = { type: string; text?: string; output?: { type: string; value: unknown } };

/**
 * What the stand-in does with a prompt, so tests can drive eve's tools without a provider:
 * - the person's last message `/tool_name {json}` → a call to that tool with that input;
 * - after a tool's result → `Risultato: <the result as JSON>`;
 * - anything else → {@link FAKE_REPLY}.
 */
export function fakeTurn(prompt: Prompt): { tool: string; input: string } | { text: string } {
  const last = prompt.at(-1);
  if (last?.role === "tool") {
    const result = (last.content as Part[]).find((p) => p.type === "tool-result")?.output;
    return { text: `Risultato: ${JSON.stringify(result?.value ?? null)}` };
  }
  if (last?.role === "user") {
    const text = (last.content as Part[])
      .map((p) => p.text ?? "")
      .join("")
      .trim();
    const m = /^\/([a-z_]+)\s*(\{.*\})?$/s.exec(text);
    if (m) return { tool: m[1] as string, input: m[2] ?? "{}" };
  }
  return { text: FAKE_REPLY };
}

/** A model that follows {@link fakeTurn}, streaming as a real provider would. */
export function fakeModel(): EveLanguageModel {
  const usage = {
    inputTokens: { total: 10, noCache: 10, cacheRead: 0, cacheWrite: 0 },
    outputTokens: { total: 12, text: 12, reasoning: 0 },
  };
  const parts = (prompt: Prompt) => {
    const turn = fakeTurn(prompt);
    return "tool" in turn
      ? {
          content: [
            { type: "tool-call" as const, toolCallId: `call_${prompt.length}`, toolName: turn.tool, input: turn.input },
          ],
          finishReason: { unified: "tool-calls" as const, raw: undefined },
        }
      : {
          content: [{ type: "text" as const, text: turn.text }],
          finishReason: { unified: "stop" as const, raw: undefined },
        };
  };
  return new MockLanguageModelV4({
    provider: "cpq-fake",
    modelId: "fake",
    doGenerate: async ({ prompt }) => ({ ...parts(prompt as Prompt), usage, warnings: [] }),
    doStream: async ({ prompt }) => {
      const { content, finishReason } = parts(prompt as Prompt);
      const body = content.flatMap((c): StreamPart[] =>
        c.type === "text"
          ? [
              { type: "text-start" as const, id: "t" },
              { type: "text-delta" as const, id: "t", delta: c.text },
              { type: "text-end" as const, id: "t" },
            ]
          : [c],
      );
      return {
        stream: simulateReadableStream<StreamPart>({
          chunks: [
            { type: "stream-start" as const, warnings: [] },
            ...body,
            { type: "finish" as const, finishReason, usage },
          ],
        }),
      };
    },
  });
}
