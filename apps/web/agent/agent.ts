import { defineAgent } from "eve";
import { agentModel } from "./lib/model";

// The model comes from the environment (lib/model.ts): the provider is one decision, made once, for the whole agent.
const { model, contextWindowTokens } = agentModel(process.env);

export default defineAgent({
  model,
  ...(contextWindowTokens ? { modelContextWindowTokens: contextWindowTokens } : {}),
  reasoning: "medium",
  // No shell, files or web: eve works only through the tools in agent/tools, each one a command the engine checks.
  defaultTools: false,
  // A runaway conversation stops before it bills: 200k input tokens not served from cache.
  limits: { sessionUsage: ({ window }) => window.inputTokens - window.cacheReadTokens >= 200_000 },
});
