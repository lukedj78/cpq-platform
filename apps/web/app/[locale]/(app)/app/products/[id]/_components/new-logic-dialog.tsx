"use client";

import { withTextIn } from "@cpq-platform/engine";
import { Button } from "@cpq-platform/ui/components/button";
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@cpq-platform/ui/components/field";
import { Icon } from "@cpq-platform/ui/components/icon";
import { Input } from "@cpq-platform/ui/components/input";
import { Label } from "@cpq-platform/ui/components/label";
import { NativeSelect, NativeSelectOption } from "@cpq-platform/ui/components/native-select";
import { RadioGroup, RadioGroupItem } from "@cpq-platform/ui/components/radio-group";
import { ResponsiveDialog } from "@cpq-platform/ui/components/responsive-dialog";
import { useLocale, useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import {
  type ConditionGroup,
  constraintToExpr,
  forbidden,
  groupToExpr,
  readsOf,
  undecided,
} from "@/lib/model/conditions";
import { toKey } from "@/lib/model/keys";
import { type ActionKind, actionKinds, type RuleAction } from "@/lib/model/rule-actions";
import { useModelWords } from "../editor/_components/use-model-words";
import { ActionFields, firstAction } from "../rules/[rule]/_components/part-fields";
import { type AttrInfo, ConditionBuilder, conditionOn } from "./condition-builder";
import { Consequences } from "./consequences";
import type { Constraint, Rule } from "./logic-tab";
import { useStudio } from "./studio-context";

const empty: ConditionGroup = { join: "all", conditions: [] };

/** What the modeler wants, and what it is made of: a Rule proposes or hides, a Constraint obliges or forbids. */
const INTENTS = [
  { id: "propose", makes: "rule", does: "setDefault" },
  { id: "hide", makes: "rule", does: "hide" },
  { id: "oblige", makes: "constraint" },
  { id: "forbid", makes: "constraint" },
] as const;
export type Intent = (typeof INTENTS)[number]["id"];

/** One question for both (Luca, 2026-12-22): «Cosa vuoi fare?». The answer decides whether it is a Rule or a Constraint. */
export function NewLogicDialog({
  start,
  link,
  onClose,
  onSave,
}: {
  /** The answer it opens on. */
  start: Intent;
  /** Drawn on the map from one to the other: what it reads, and the attribute it acts on. */
  link?: { from: string; to: string };
  onClose: () => void;
  onSave: (kind: "rule" | "constraint", element: Rule | Constraint) => Promise<void>;
}) {
  const t = useTranslations("Studio");
  const locale = useLocale();
  const { draft, pending } = useStudio();
  const model = draft.document.model;
  const attributes = model.attributes as AttrInfo[];
  const reads = useMemo(() => readsOf(model), [model]);
  const words = useModelWords(model);
  /** The first attribute it can be done to. */
  const first = (does: ActionKind): RuleAction | null => {
    const fits = attributes.filter((a) => actionKinds(a).includes(does));
    const target = fits.find((a) => a.id === link?.to) ?? fits[0];
    return target ? firstAction(target, does) : null;
  };
  const [intent, setIntent] = useState<Intent>(start);
  const [name, setName] = useState("");
  const on = (id: string | undefined): ConditionGroup => {
    const read = reads.find((r) => r.id === id);
    return read ? { join: "all", conditions: [conditionOn(read)] } : empty;
  };
  const [when, setWhen] = useState(() => on(link?.from));
  // Each answer keeps what was written under it: going back and forth loses nothing.
  const [actions, setActions] = useState({ setDefault: first("setDefault"), hide: first("hide") });
  const [must, setMust] = useState(() => on(link?.to));
  const [severity, setSeverity] = useState<Constraint["severity"]>("hard");
  const [message, setMessage] = useState("");
  const chosen = INTENTS.find((x) => x.id === intent) ?? INTENTS[0];
  const action = chosen.makes === "rule" ? actions[chosen.does] : null;
  const id = toKey(name);
  const ready =
    (chosen.makes === "rule" ? action !== null : must.conditions.length > 0 && !undecided(groupToExpr(must))) &&
    !undecided(groupToExpr(when));

  const build = (): Rule | Constraint | null => {
    const said = message.trim();
    if (!ready) return null;
    if (chosen.makes === "constraint")
      return {
        id,
        label: name.trim(),
        severity,
        expr: constraintToExpr(when, intent === "forbid" ? forbidden(must) : must),
        message: withTextIn(undefined, locale, said),
      };
    if (!action) return null;
    return {
      id,
      label: name.trim(),
      priority: 0,
      when: groupToExpr(when),
      actions: [action],
      ...(said ? { message: withTextIn(undefined, locale, said) } : {}),
    };
  };
  const made = build();

  return (
    <ResponsiveDialog open onOpenChange={(open) => (open ? null : onClose())} title={t("intentTitle")}>
      <form
        className="pb-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (made) void onSave(chosen.makes, made);
        }}
      >
        <FieldGroup>
          <RadioGroup<Intent>
            aria-label={t("intentTitle")}
            gap={10}
            className="grid grid-cols-2 max-md:grid-cols-1"
            value={intent}
            onValueChange={(next) => (next ? setIntent(next) : null)}
          >
            {INTENTS.map((x) => (
              <Label key={x.id} variant="option">
                <RadioGroupItem variant="hidden" value={x.id} />
                <span className="flex items-start gap-3">
                  <Icon name={x.makes === "rule" ? "workflow" : "lock"} />
                  <span className="grid gap-0.5">
                    <span className="font-label">{t(`intent.${x.id}`)}</span>
                    <small className="text-caption text-muted-foreground">{t(`intentText.${x.id}`)}</small>
                  </span>
                </span>
              </Label>
            ))}
          </RadioGroup>
          <Field>
            <FieldLabel htmlFor="logic-name">{t("label")}</FieldLabel>
            <Input id="logic-name" required value={name} onChange={(e) => setName(e.target.value)} />
            <FieldDescription>
              {t("id")}: <code className="font-mono">{id || "…"}</code>
            </FieldDescription>
          </Field>
          <ConditionBuilder
            legend={t("when")}
            emptyLabel={t("always")}
            attributes={reads}
            value={when}
            onChange={setWhen}
          />
          {action ? (
            <FieldSet>
              <FieldLegend variant="label">{t(`intentThen.${intent}`)}</FieldLegend>
              <ActionFields
                fixed
                action={action}
                attributes={attributes}
                words={words}
                onChange={(next) => setActions({ ...actions, [next.do]: next })}
              />
            </FieldSet>
          ) : chosen.makes === "constraint" ? (
            <>
              <ConditionBuilder
                legend={t(`intentThen.${intent}`)}
                emptyLabel={t("none")}
                attributes={reads}
                value={must}
                onChange={setMust}
              />
              <Field>
                <FieldLabel htmlFor="logic-severity">{t("severity")}</FieldLabel>
                <NativeSelect
                  id="logic-severity"
                  value={severity}
                  onChange={(e) => setSeverity(e.target.value as Constraint["severity"])}
                >
                  <NativeSelectOption value="hard">{t("severities.hard")}</NativeSelectOption>
                  <NativeSelectOption value="soft">{t("severities.soft")}</NativeSelectOption>
                </NativeSelect>
              </Field>
            </>
          ) : null}
          <Field>
            <FieldLabel htmlFor="logic-message">{t("message")}</FieldLabel>
            <Input
              id="logic-message"
              required={chosen.makes === "constraint"}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
            />
            {chosen.makes === "constraint" ? <FieldDescription>{t("messageHelp")}</FieldDescription> : null}
          </Field>
          <Consequences kind={chosen.makes} element={made} isNew />
          <Button type="submit" disabled={pending || !id || !ready}>
            {pending ? t("saving") : t(chosen.makes === "rule" ? "createRule" : "createConstraint")}
          </Button>
        </FieldGroup>
      </form>
    </ResponsiveDialog>
  );
}
