/**
 * F6.8.15: the check that a person's browser sends the public forms (Vercel BotID). It works only on Vercel, which
 * serves its script and gives the verdict: elsewhere (local, CI) it is off on both sides, and the limits still count.
 */
export const personCheckOn = process.env.PERSON_CHECK === "1";

/**
 * Basic, the free level, written here so that the project's setting in Vercel can't turn on the paid one. The server
 * must ask for the same level.
 */
export const personCheckLevel = { checkLevel: "basic" } as const;

/** The pages whose server actions ask `isProgram`: one missing here has every request from it refused. */
export const personCheckPaths = ["/*/demo", "/*/contact", "/*/embed/*"].map((path) => ({
  path,
  method: "POST" as const,
  advancedOptions: personCheckLevel,
}));
