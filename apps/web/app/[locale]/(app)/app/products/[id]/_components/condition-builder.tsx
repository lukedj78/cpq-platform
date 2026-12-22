"use client";

import { Button } from "@cpq-platform/ui/components/button";
import { Field, FieldLabel, FieldLegend, FieldSet } from "@cpq-platform/ui/components/field";
import { Input } from "@cpq-platform/ui/components/input";
import { NativeSelect, NativeSelectOption } from "@cpq-platform/ui/components/native-select";
import { Delete02Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useTranslations } from "next-intl";
import type { Condition, ConditionGroup, Op } from "@/lib/model/conditions";

export interface AttrInfo {
  id: string;
  label?: string;
  type: string;
  options?: { id: string; label?: string }[];
}

export const opsFor = (type: string): Op[] =>
  type === "enum"
    ? ["in", "notIn"]
    : type === "multiEnum"
      ? ["has"]
      : type === "boolean"
        ? ["=="]
        : type === "string"
          ? ["==", "!="]
          : ["==", "!=", "<", "<=", ">", ">="];

export const defaultValue = (a: AttrInfo, op: Op): Condition["value"] =>
  op === "in" || op === "notIn"
    ? [a.options?.[0]?.id ?? ""]
    : op === "has"
      ? (a.options?.[0]?.id ?? "")
      : a.type === "boolean"
        ? true
        : a.type === "string"
          ? ""
          : 0;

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
        return (
          <div key={key} className="grid grid-cols-[1fr_auto_1fr_auto] items-end gap-2">
            <Field>
              <FieldLabel htmlFor={`cond-attr-${key}`}>{t("attribute")}</FieldLabel>
              <NativeSelect
                id={`cond-attr-${key}`}
                value={c.attr}
                onChange={(e) => {
                  const next = byId.get(e.target.value);
                  if (!next) return;
                  const op = opsFor(next.type)[0] as Op;
                  set(i, { attr: next.id, op, value: defaultValue(next, op) });
                }}
              >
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
                  set(i, { ...c, op, value: a ? defaultValue(a, op) : c.value });
                }}
              >
                {opsFor(a?.type ?? "integer").map((op) => (
                  <NativeSelectOption key={op} value={op}>
                    {t(`ops.${op}`)}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            </Field>
            <Field>
              <FieldLabel htmlFor={`cond-value-${key}`}>{t("value")}</FieldLabel>
              <ValueInput
                id={`cond-value-${key}`}
                attr={a}
                condition={c}
                onChange={(v) => set(i, { ...c, value: v })}
              />
            </Field>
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
            const op = opsFor(first.type)[0] as Op;
            onChange({
              ...value,
              conditions: [...value.conditions, { attr: first.id, op, value: defaultValue(first, op) }],
            });
          }}
        >
          {t("addCondition")}
        </Button>
      </div>
    </FieldSet>
  );
}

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
  if (attr?.options && (condition.op === "in" || condition.op === "notIn")) {
    // One option per condition keeps the form flat; "is one of" with several values comes from eve or the graph.
    const v = (condition.value as string[])[0] ?? "";
    return (
      <NativeSelect id={id} value={v} onChange={(e) => onChange([e.target.value])}>
        {attr.options.map((o) => (
          <NativeSelectOption key={o.id} value={o.id}>
            {o.label ?? o.id}
          </NativeSelectOption>
        ))}
      </NativeSelect>
    );
  }
  if (attr?.options && condition.op === "has")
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
