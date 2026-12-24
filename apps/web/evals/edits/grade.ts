import { applyCommand, checkDraft, compile, type DraftDocument, evaluate } from "@cpq-platform/engine";
import type { EditCase } from "./cases";

export type Grade = { ok: true } | { ok: false; reason: string };

/**
 * The engine's verdict on what eve proposed for one request: each command must be accepted, the draft must stay
 * publishable, and the case's configurations and checks must come out as the person asked. Pure, so the same verdict
 * holds in the eval and in the unit test that keeps the cases honest.
 */
export function grade(c: EditCase, base: DraftDocument, commands: readonly unknown[]): Grade {
  if (c.noChange)
    return commands.length === 0 ? { ok: true } : { ok: false, reason: `proposed ${commands.length} change(s)` };
  if (commands.length === 0) return { ok: false, reason: "proposed nothing" };
  let document = base;
  for (const [i, command] of commands.entries()) {
    const r = applyCommand(document, command);
    if (!r.ok) return { ok: false, reason: `change ${i + 1} refused: ${r.message}` };
    document = r.document;
  }
  const draft = checkDraft(document);
  if (!draft.publishable) {
    const errors = draft.diagnostics.filter((d) => d.level === "error").map((d) => d.message);
    return { ok: false, reason: `draft not publishable: ${errors.join("; ")}` };
  }
  const failed = c.check?.(document);
  if (failed) return { ok: false, reason: failed };
  const model = compile(document.model);
  for (const e of c.expect ?? []) {
    const status = evaluate(model, e.selections).status;
    const valid = status === "valid" || status === "validWithWarnings";
    if (valid !== (e.status === "valid"))
      return { ok: false, reason: `${JSON.stringify(e.selections)} is ${status}, expected ${e.status}` };
  }
  return { ok: true };
}
