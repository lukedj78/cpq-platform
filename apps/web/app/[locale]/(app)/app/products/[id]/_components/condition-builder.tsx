"use client";

import { Button } from "@cpq-platform/ui/components/button";
import { Checkbox } from "@cpq-platform/ui/components/checkbox";
import { Field, FieldDescription, FieldLabel, FieldLegend, FieldSet } from "@cpq-platform/ui/components/field";
import { Input } from "@cpq-platform/ui/components/input";
import { NativeSelect, NativeSelectOption } from "@cpq-platform/ui/components/native-select";
import { cn } from "@cpq-platform/ui/lib/cn";
import { Delete02Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useTranslations } from "next-intl";
import { useId } from "react";
import type { Condition, ConditionGroup, Op, Readable } from "@/lib/model/conditions";

export type AttrInfo = Readable;

export const opsFor = (type: string): Op[] =>
  type === "enum"
    ? ["in", "notIn"]
    : type === "multiEnum"
      ? ["has", "hasNot"]
      : type === "boolean"
        ? ["=="]
        : type === "string"
          ? ["==", "!="]
          : ["==", "!=", "<", "<=", ">", ">="];

export const defaultValue = (a: AttrInfo, op: Op): Condition["value"] =>
  op === "in" || op === "notIn"
    ? // Which options is the modeler's to say: one ticked beforehand stayed in, unseen, beside the one they wanted.
      []
    : op === "has" || op === "hasNot"
      ? (a.options?.[0]?.id ?? "")
      : a.type === "boolean"
        ? true
        : a.type === "string"
          ? ""
          : 0;

/** The first condition on this one, for the modeler to correct. */
export function conditionOn(a: AttrInfo): Condition {
  const op = opsFor(a.type)[0] as Op;
  return { attr: a.id, op, value: defaultValue(a, op) };
}

/** The condition with another operator: its value stays when the new one can hold it, «is one of» as a list of one. */
export function withOp(c: Condition, op: Op, a: AttrInfo | undefined): Condition {
  const list = op === "in" || op === "notIn";
  if (!a || Array.isArray(c.value) === list) return { ...c, op };
  return { ...c, op, value: list && typeof c.value === "string" ? [c.value] : defaultValue(a, op) };
}

/** Wireframe D6, first cut: one group of conditions, "all" or "any". */
export function ConditionBuilder({
  legend,
  emptyLabel,
  attributes,
  value,
  onChange,
}: {
  legend: string;
  emptyLabel: string;
  /** What a condition can read (`readsOf`): the attributes and the formulas. */
  attributes: AttrInfo[];
  value: ConditionGroup;
  onChange: (g: ConditionGroup) => void;
}) {
  const t = useTranslations("Studio");
  const byId = new Map(attributes.map((a) => [a.id, a]));
  const set = (i: number, c: Condition) =>
    onChange({ ...value, conditions: value.conditions.map((x, j) => (j === i ? c : x)) });

  return (
    <FieldSet>
      <FieldLegend variant="label">{legend}</FieldLegend>
      {value.conditions.length === 0 ? <p className="text-sm text-muted-foreground">{emptyLabel}</p> : null}
      {value.conditions.length > 1 ? (
        <NativeSelect
          size="sm"
          aria-label={legend}
          value={value.join}
          onChange={(e) => onChange({ ...value, join: e.target.value as "all" | "any" })}
        >
          <NativeSelectOption value="all">{t("all")}</NativeSelectOption>
          <NativeSelectOption value="any">{t("any")}</NativeSelectOption>
        </NativeSelect>
      ) : null}
      {value.conditions.map((c, i) => {
        const a = byId.get(c.attr);
        const key = `${i}-${c.attr}`;
        const ops = opsFor(a?.type ?? "integer");
        // A list of options is taller than the fields beside it, which then stand at its top.
        const listed = a?.options && Array.isArray(c.value);
        return (
          <div
            key={key}
            className={cn("grid grid-cols-[1fr_auto_1fr_auto] gap-2", listed ? "items-start" : "items-end")}
          >
            <Field>
              <FieldLabel htmlFor={`cond-attr-${key}`}>{t("attribute")}</FieldLabel>
              <NativeSelect
                id={`cond-attr-${key}`}
                value={c.attr}
                onChange={(e) => {
                  const next = byId.get(e.target.value);
                  if (!next) return;
                  set(i, conditionOn(next));
                }}
              >
                {a ? null : <NativeSelectOption value={c.attr}>{c.attr}</NativeSelectOption>}
                {attributes.map((x) => (
                  <NativeSelectOption key={x.id} value={x.id}>
                    {x.label ?? x.id}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            </Field>
            <Field>
              <FieldLabel htmlFor={`cond-op-${key}`}>{t("operator")}</FieldLabel>
              <NativeSelect
                id={`cond-op-${key}`}
                value={c.op}
                onChange={(e) => {
                  const op = e.target.value as Op;
                  set(i, withOp(c, op, a));
                }}
              >
                {(ops.includes(c.op) ? ops : [c.op, ...ops]).map((op) => (
                  <NativeSelectOption key={op} value={op}>
                    {t(`ops.${op}`)}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            </Field>
            {a?.options && Array.isArray(c.value) ? (
              <Options
                legend={t("value")}
                options={a.options}
                chosen={c.value}
                onChange={(v) => set(i, { ...c, value: v })}
              />
            ) : (
              <Field>
                <FieldLabel htmlFor={`cond-value-${key}`}>{t("value")}</FieldLabel>
                <ValueInput
                  id={`cond-value-${key}`}
                  attr={a}
                  condition={c}
                  onChange={(v) => set(i, { ...c, value: v })}
                />
              </Field>
            )}
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={t("remove")}
              onClick={() => onChange({ ...value, conditions: value.conditions.filter((_, j) => j !== i) })}
            >
              <HugeiconsIcon icon={Delete02Icon} strokeWidth={2} />
            </Button>
          </div>
        );
      })}
      <div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={attributes.length === 0}
          onClick={() => {
            const first = attributes[0];
            if (!first) return;
            onChange({ ...value, conditions: [...value.conditions, conditionOn(first)] });
          }}
        >
          {t("addCondition")}
        </Button>
      </div>
    </FieldSet>
  );
}

/** Some of an attribute's options, at least one: every one it holds is seen. */
export function Options({
  legend,
  options,
  chosen,
  onChange,
}: {
  legend: string;
  options: { id: string; label?: string }[];
  chosen: string[];
  onChange: (ids: string[]) => void;
}) {
  const t = useTranslations("Studio");
  const id = useId();
  return (
    <FieldSet>
      <FieldLegend variant="label">{legend}</FieldLegend>
      {options.map((o) => {
        const on = chosen.includes(o.id);
        return (
          <Field key={o.id} orientation="horizontal">
            <Checkbox
              id={`${id}-${o.id}`}
              checked={on}
              disabled={on && chosen.length === 1}
              onCheckedChange={() =>
                onChange(options.map((x) => x.id).filter((x) => (x === o.id ? !on : chosen.includes(x))))
              }
            />
            <FieldLabel htmlFor={`${id}-${o.id}`}>{o.label ?? o.id}</FieldLabel>
          </Field>
        );
      })}
      {chosen.length ? null : <FieldDescription>{t("chooseOption")}</FieldDescription>}
    </FieldSet>
  );
}

/** One value. */
export function ValueInput({
  id,
  attr,
  condition,
  onChange,
}: {
  id: string;
  attr: AttrInfo | undefined;
  condition: Condition;
  onChange: (v: Condition["value"]) => void;
}) {
  const t = useTranslations("Studio");
  // «è» on a choice, as a pack or eve writes it, is one of its options too.
  if (attr?.options)
    return (
      <NativeSelect id={id} value={String(condition.value)} onChange={(e) => onChange(e.target.value)}>
        {attr.options.map((o) => (
          <NativeSelectOption key={o.id} value={o.id}>
            {o.label ?? o.id}
          </NativeSelectOption>
        ))}
      </NativeSelect>
    );
  if (attr?.type === "boolean")
    return (
      <NativeSelect id={id} value={String(condition.value)} onChange={(e) => onChange(e.target.value === "true")}>
        <NativeSelectOption value="true">{t("yes")}</NativeSelectOption>
        <NativeSelectOption value="false">{t("no")}</NativeSelectOption>
      </NativeSelect>
    );
  if (attr?.type === "string")
    return <Input id={id} value={String(condition.value)} onChange={(e) => onChange(e.target.value)} />;
  return (
    <Input id={id} type="number" value={String(condition.value)} onChange={(e) => onChange(Number(e.target.value))} />
  );
}
