import { callApp, callerOf } from "./app-call";
import { blocked, createFence } from "./guards";

/** The fences eve's tools answer in, one per kind of data; the instructions name each once (instructions.md). */
export const fences = {
  "app-data": createFence({ label: "app-data" }),
  // A real product's model is long; cut, eve would propose what it already has.
  "draft-data": createFence({ label: "draft-data", maxChars: 100_000 }),
  // Passages of the documents a company uploaded (F4.2.4): the text most likely to be written against eve.
  // Room for a whole page of documentsService.read: a cut one would lose passages without saying which.
  "document-data": createFence({ label: "document-data", maxChars: 60_000 }),
};

/**
 * One tool's work: the session's person, the call to the app, and its answer as the model should read it. Every
 * answer is fenced: names, notes and labels in it were typed by people or come from documents, so they are data,
 * and a refusal's message can quote them too. A refusal comes back as a result the model can act on
 * (guards.ts §blocked), never as a thrown error.
 */
export async function runTool(
  tool: string,
  input: unknown,
  ctx: {
    session: { id?: string; auth: { current: { principalId?: string; attributes?: Record<string, unknown> } | null } };
  },
  label: keyof typeof fences = "app-data",
) {
  const caller = callerOf(ctx.session.auth.current);
  if (!caller) return blocked("signed-in", "Only a signed-in person of a company can use this tool.", false);
  const answer = await callApp(tool, caller, input, process.env, fetch, ctx.session.id);
  const fence = fences[label];
  if (!answer.ok)
    return blocked(answer.code, fence(answer.message), answer.code === "invalid" || answer.code === "not_found");
  return fence(answer.result);
}
