import { defineHook } from "eve/hooks";
import { callApp, callerOf } from "../lib/app-call";

/**
 * What eve's model calls cost (roadmap F4.1.5, board F9 «Costo AI»). Each model call's tokens, and its cost when the
 * provider reports one, go to the app on the session's person's behalf; the app adds them to the session's work.
 * A session nobody signed in to (eve dev, a schedule) records nothing.
 */
export default defineHook({
  events: {
    async "usage.recorded"(event, ctx) {
      if (event.data.kind !== "model") return;
      const caller = callerOf(ctx.session.auth.current);
      if (!caller) return;
      const { inputTokens, outputTokens, costUsd } = event.data.usage;
      if (!inputTokens && !outputTokens && !costUsd) return;
      const answer = await callApp(
        "record_usage",
        caller,
        { inputTokens, outputTokens, costUsd: costUsd ?? 0 },
        process.env,
        fetch,
        ctx.session.id,
      );
      if (!answer.ok) console.warn("eve usage not recorded", { code: answer.code });
    },
  },
});
