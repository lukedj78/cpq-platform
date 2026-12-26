import { createAnthropic } from "@ai-sdk/anthropic";
import { gateway as aiGateway, simulateReadableStream, wrapLanguageModel } from "ai";
import { MockLanguageModelV4 } from "ai/test";
import type { EveLanguageModel } from "eve";

/**
 * Which model eve talks to (ADR 0002, ADR 0006). Where the model runs decides where the customers' documents go, so
 * nothing reaches a model unless the environment, or the organization's own key, names one.
 *
 * The platform's model, from the environment:
 * - `EVE_MODEL=fake`: a stand-in that answers without calling anyone, for tests and local work.
 * - `EVE_MODEL=gateway:<provider>/<model>` (e.g. `gateway:anthropic/claude-sonnet-5.5`): that model through Vercel's
 *   AI Gateway, which signs in with the deployment's own token, so no key is stored. Every request asks the Gateway
 *   for providers that do not train on it (F4.1.3, docs/security/ai-data-policy.md): with none, the request fails.
 * - `EVE_MODEL=anthropic`: the platform's own Anthropic account, with `ANTHROPIC_API_KEY` and `EVE_ANTHROPIC_MODEL`
 *   (default {@link DEFAULT_ANTHROPIC_MODEL}); used to run eve's evals with an Anthropic key (evals/).
 * - unset: no platform model; only organizations with their own key have eve.
 *
 * An organization's own key (BYOK, board C14) wins over the platform's model: eve then runs on that organization's
 * Anthropic account, with `EVE_ANTHROPIC_MODEL`, else the model of the version chosen in the console (board P24). A key that fails (expired,
 * out of credit) fails the turn: eve never moves to the platform's paid model on its own. Both are prototype choices,
 * for test data only: ADR 0006 records when they are reviewed.
 */
export interface AgentModel {
  /** A model instance, or an AI Gateway model id that eve resolves itself. */
  model: EveLanguageModel | string;
  /** Set for a model instance: eve plans compaction with it and does not start without it. */
  contextWindowTokens?: number;
}

export const DEFAULT_ANTHROPIC_MODEL = "claude-sonnet-5-6";

/** The platform's model, or null when the environment names none. A value it does not know is a mistake, not "none". */
export function platformModel(env: Record<string, string | undefined>): AgentModel | null {
  const choice = env.EVE_MODEL ?? "";
  if (choice === "") return null;
  if (choice === "fake") return { model: fakeModel(), contextWindowTokens: 64_000 };
  if (choice === "anthropic") {
    const key = env.ANTHROPIC_API_KEY ?? "";
    if (key === "") throw new Error("EVE_MODEL=anthropic needs ANTHROPIC_API_KEY: eve stays off until it is set.");
    return ownModel({ provider: "anthropic", key }, env);
  }
  const gateway = /^gateway:([a-z0-9-]+\/[a-z0-9.-]+)$/.exec(choice)?.[1];
  // The smallest window of the models eve may use: compaction starts early rather than late.
  if (gateway) return { model: noTraining(aiGateway(gateway)), contextWindowTokens: 200_000 };
  throw new Error(`EVE_MODEL is not set to a known model (got "${choice}"): eve stays off until it is chosen.`);
}

/**
 * F4.1.3: no training on customers' data. Through AI Gateway each request carries `disallowPromptTraining`, so the
 * Gateway routes it only to providers bound not to train on it, or fails it. Set on every call, whatever else the
 * call already asks of the Gateway.
 */
export function noTraining(model: Parameters<typeof wrapLanguageModel>[0]["model"]) {
  return wrapLanguageModel({
    model,
    middleware: {
      specificationVersion: "v4",
      transformParams: async ({ params }) => ({
        ...params,
        providerOptions: {
          ...params.providerOptions,
          gateway: { ...params.providerOptions?.gateway, disallowPromptTraining: true },
        },
      }),
    },
  });
}

/** An organization's own key, as the app hands it to the agent (app/api/eve/tools/[tool], model_key). */
export interface OwnKey {
  provider: "anthropic";
  key: string;
  /** The model of the version the platform chose (board P24). */
  model?: string;
}

/** The model on the organization's own account. */
export function ownModel(own: OwnKey, env: Record<string, string | undefined>): AgentModel {
  const id = env.EVE_ANTHROPIC_MODEL || own.model || DEFAULT_ANTHROPIC_MODEL;
  // The smallest window of the models eve may use: compaction starts early rather than late.
  return { model: createAnthropic({ apiKey: own.key })(id), contextWindowTokens: 200_000 };
}

/** The model for one call: the organization's own key first, then the platform's; neither, and the turn fails. */
export function chooseModel(own: OwnKey | null, platform: AgentModel | null, env: Record<string, string | undefined>) {
  if (own) return ownModel(own, env);
  if (platform) return platform;
  throw new Error("eve has no model for this organization: no key of its own and no platform model.");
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
