"use client";

import { Button } from "@cpq-platform/ui/components/button";
import { Field, FieldGroup, FieldLabel } from "@cpq-platform/ui/components/field";
import { NativeSelect, NativeSelectOptGroup, NativeSelectOption } from "@cpq-platform/ui/components/native-select";
import { ResponsiveDialog } from "@cpq-platform/ui/components/responsive-dialog";
import {
  SegmentedControl,
  SegmentedControlIndicator,
  SegmentedControlItem,
} from "@cpq-platform/ui/components/segmented-control";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { type ConditionGroup, groupToExpr, readsOf, undecided } from "@/lib/model/conditions";
import { type Connection, connectable, withCondition } from "@/lib/model/connect";
import { type ElementRef, keyOf, refOf } from "@/lib/model/graph";
import { elementOfLogic, logicOf } from "@/lib/model/logic";
import type { RuleAction } from "@/lib/model/rule-actions";
import { type AttrInfo, ConditionBuilder, conditionOn } from "../../_components/condition-builder";
import { Consequences } from "../../_components/consequences";
import { useStudio } from "../../_components/studio-context";
import { ActionFields, firstAction } from "../../rules/[rule]/_components/part-fields";
import { useModelWords } from "./use-model-words";

/** Without a hand on the map: the same link, its other end chosen from a list. */
export function LinkTargetDialog({
  from,
  onClose,
  onPick,
}: {
  from: ElementRef;
  onClose: () => void;
  onPick: (to: ElementRef) => void;
}) {
  const t = useTranslations("Map");
  const { draft } = useStudio();
  const { model } = draft.document;
  const words = useModelWords(model);
  const targets = useMemo(() => connectable(model, from), [model, from]);
  const [chosen, setChosen] = useState(targets[0] ? keyOf(targets[0]) : "");
  const kinds = [...new Set(targets.map((x) => x.kind))];
  return (
    <ResponsiveDialog
      open
      onOpenChange={(open) => (open ? null : onClose())}
      title={t("linkFrom", { name: words.called(from) })}
    >
      <form
        className="pb-4"
        onSubmit={(e) => {
          e.preventDefault();
          const to = refOf(model, chosen);
          if (to) onPick(to);
        }}
      >
        <FieldGroup>
          <Field>
            <FieldLabel htmlFor="link-to">{t("linkTo")}</FieldLabel>
            <NativeSelect id="link-to" className="w-full" value={chosen} onChange={(e) => setChosen(e.target.value)}>
              {kinds.map((kind) => (
                <NativeSelectOptGroup key={kind} label={t(`kind.${kind}`)}>
                  {targets
                    .filter((x) => x.kind === kind)
                    .map((x) => (
                      <NativeSelectOption key={keyOf(x)} value={keyOf(x)}>
                        {words.called(x)}
                      </NativeSelectOption>
                    ))}
                </NativeSelectOptGroup>
              ))}
            </NativeSelect>
          </Field>
          <Button type="submit" disabled={!chosen}>
            {t("linkNext")}
          </Button>
        </FieldGroup>
      </form>
    </ResponsiveDialog>
  );
}

/** What a line drawn to a Rule or a Constraint still has to say: the condition it reads, or what the Rule does (D3). */
export function LinkDialog({
  link,
  onClose,
  onSaved,
}: {
  link: Connection;
  onClose: () => void;
  onSaved: (ref: ElementRef) => void;
}) {
  const t = useTranslations("Map");
  const ts = useTranslations("Studio");
  const { draft, apply, pending } = useStudio();
  const { model } = draft.document;
  const words = useModelWords(model);
  const reads = useMemo(() => readsOf(model), [model]);
  const attributes = model.attributes as AttrInfo[];
  const doing = link.makes === "action";
  const logicRef = doing ? link.from : link.to;
  const other = doing ? link.to : link.from;
  const kind = logicRef.kind === "rule" ? "rule" : "constraint";
  const logic = logicOf(model, kind, logicRef.id);
  const [group, setGroup] = useState<ConditionGroup>(() => {
    const read = reads.find((r) => r.id === other.id);
    return { join: "all", conditions: read ? [conditionOn(read)] : [] };
  });
  const [side, setSide] = useState<"when" | "must">("when");
  const [action, setAction] = useState<RuleAction | null>(() => {
    const target = attributes.find((a) => a.id === other.id);
    return doing && target ? firstAction(target) : null;
  });
  if (!logic) return null;
  const ready = doing ? action !== null : group.conditions.length > 0 && !undecided(groupToExpr(group));
  const whole =
    doing && action
      ? { ...logic, actions: [...logic.actions, action] }
      : {
          ...logic,
          // A Rule has one side only: when it fires.
          when: withCondition(logic.when, groupToExpr(group), kind === "rule" ? "must" : side),
        };
  const edited = ready ? elementOfLogic(kind, whole) : null;
  return (
    <ResponsiveDialog
      open
      onOpenChange={(open) => (open ? null : onClose())}
      title={t("linkTitle", { from: words.called(link.from), to: words.called(link.to) })}
    >
      <form
        className="pb-4"
        onSubmit={async (e) => {
          e.preventDefault();
          if (edited && (await apply({ type: `${kind}.update`, [kind]: edited }))) onSaved(logicRef);
        }}
      >
        <FieldGroup>
          {action ? (
            <ActionFields action={action} attributes={attributes} words={words} onChange={setAction} />
          ) : (
            <>
              {kind === "constraint" ? (
                <SegmentedControl<"when" | "must">
                  aria-label={t("linkSide")}
                  value={side}
                  onValueChange={(v) => setSide(v === "must" ? "must" : "when")}
                >
                  <SegmentedControlIndicator />
                  <SegmentedControlItem value="when">{ts("when")}</SegmentedControlItem>
                  <SegmentedControlItem value="must">{ts("mustHold")}</SegmentedControlItem>
                </SegmentedControl>
              ) : null}
              <ConditionBuilder
                legend={t(kind === "rule" ? "linkRule" : side === "when" ? "linkWhen" : "linkMust")}
                emptyLabel={ts("none")}
                attributes={reads}
                value={group}
                onChange={setGroup}
              />
            </>
          )}
          <Consequences kind={kind} element={edited} isNew={false} />
          <Button type="submit" disabled={pending || !ready}>
            {pending ? ts("saving") : t("linkSave")}
          </Button>
        </FieldGroup>
      </form>
    </ResponsiveDialog>
  );
}
