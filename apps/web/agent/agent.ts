import { defineAgent } from "eve";
import { defineDynamic } from "eve/models";
import { callerOf } from "./lib/app-call";
import { chooseModel, platformModel } from "./lib/model";
import { ownKeys } from "./lib/own-key";

// The platform's model comes from the environment; an organization's own key (C14) wins over it (lib/model.ts).
const platform = platformModel(process.env);
const ownKeyOf = ownKeys();

export default defineAgent({
  model: defineDynamic(async (ctx) => {
    const caller = callerOf(ctx.session.auth.current);
    const { model, contextWindowTokens } = chooseModel(caller ? await ownKeyOf(caller) : null, platform, process.env);
    return contextWindowTokens ? { model, modelContextWindowTokens: contextWindowTokens } : model;
  }),
  reasoning: "medium",
  // No shell, files or web: eve works only through the tools in agent/tools, each one a command the engine checks.
  defaultTools: false,
  // A runaway conversation stops before it bills: 200k input tokens not served from cache.
  limits: { sessionUsage: ({ window }) => window.inputTokens - window.cacheReadTokens >= 200_000 },
});
