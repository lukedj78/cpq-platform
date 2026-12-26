import type { ConfigureCase } from "./cases";

export interface ConfigureGrade {
  /** Values asked for that eve did not propose, or proposed otherwise. */
  missed: string[];
  /** Values eve chose for the person. */
  invented: string[];
  /** What her reply should say and does not. */
  unsaid: string | null;
}

/** The verdict on the last configuration eve proposed for a request, and on her reply. */
export function gradeConfiguration(c: ConfigureCase, selections: Record<string, unknown>, reply: string) {
  const differs = (id: string) => selections[id] !== c.selections[id];
  const must = c.refused ?? c.asks;
  return {
    missed: Object.keys(c.selections).filter(differs),
    invented: Object.keys(selections).filter((id) => !(id in c.selections)),
    unsaid: must && !(must.test(reply) && (c.refused || reply.includes("?"))) ? String(must) : null,
  } satisfies ConfigureGrade;
}
