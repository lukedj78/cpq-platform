import { callApp, callerOf } from "./app-call";
import { blocked } from "./guards";

/**
 * One tool's work: the session's person, the call to the app, and its answer as the model should read it. A refusal
 * comes back as a result the model can act on (guards.ts §blocked), never as a thrown error.
 */
export async function runTool(
  tool: string,
  input: unknown,
  ctx: {
    session: { id?: string; auth: { current: { principalId?: string; attributes?: Record<string, unknown> } | null } };
  },
) {
  const caller = callerOf(ctx.session.auth.current);
  if (!caller) return blocked("signed-in", "Only a signed-in person of a company can use this tool.", false);
  const answer = await callApp(tool, caller, input, process.env, fetch, ctx.session.id);
  if (!answer.ok) return blocked(answer.code, answer.message, answer.code === "invalid" || answer.code === "not_found");
  return answer.result;
}
