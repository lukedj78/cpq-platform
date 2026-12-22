/**
 * What a Rule does, changed from one kind to another (the panel of wireframe D3): the value it had is kept when the
 * new kind can hold it, otherwise the attribute's first one, for the modeler to correct.
 */
export type RuleAction =
  | { do: "require" | "exclude"; attr: string; values: (string | boolean)[] }
  | { do: "setDefault"; attr: string; value: string | number | boolean }
  | { do: "hide"; attr: string };
export type ActionKind = RuleAction["do"];

interface Target {
  type: string;
  min?: number;
  options?: { id: string }[];
}

/** Only a choice or a yes/no has values to require or exclude; a text has none to propose from here. */
export function actionKinds(target: Target): ActionKind[] {
  if (target.type === "boolean" || target.type === "enum" || target.type === "multiEnum")
    return ["require", "exclude", "setDefault", "hide"];
  return target.type === "string" ? ["hide"] : ["setDefault", "hide"];
}

/**
 * What a Rule is offered to do: it proposes or hides. To require or forbid is a Constraint's (Luca, 2026-12-22); a Rule
 * that already does it goes on doing it.
 */
export const offeredKinds = (target: Target, now?: ActionKind): ActionKind[] =>
  actionKinds(target).filter(
    (kind) => kind === "setDefault" || kind === "hide" || now === "require" || now === "exclude",
  );

export function retype(action: RuleAction, kind: ActionKind, target: Target): RuleAction {
  if (action.do === kind) return action;
  const { attr } = action;
  if (kind === "hide") return { do: "hide", attr };
  const had = "values" in action ? action.values[0] : "value" in action ? action.value : undefined;
  const value = had ?? (target.type === "boolean" ? true : (target.options?.[0]?.id ?? target.min ?? 0));
  if (kind === "setDefault") return { do: "setDefault", attr, value };
  const values = "values" in action ? action.values : typeof value === "number" ? [] : [value];
  return { do: kind, attr, values };
}
