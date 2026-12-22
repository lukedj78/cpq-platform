"use client";

import type { DraftDocument, Expr } from "@cpq-platform/engine";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@cpq-platform/ui/components/field";
import { Input } from "@cpq-platform/ui/components/input";
import { NativeSelect, NativeSelectOption } from "@cpq-platform/ui/components/native-select";
import { useLocale, useTranslations } from "next-intl";
import { useId } from "react";
import { type Condition, conditionToExpr, type Op } from "@/lib/model/conditions";
import { type ActionKind, actionKinds, offeredKinds, type RuleAction, retype } from "@/lib/model/rule-actions";
import {
  type AttrInfo,
  defaultValue,
  Options,
  opsFor,
  ValueInput,
  withOp,
} from "../../../_components/condition-builder";
import type { ModelWords } from "../../../editor/_components/use-model-words";

type Attribute = DraftDocument["model"]["attributes"][number];

/** The first condition an attribute can have, for the modeler to correct. */
export function firstCondition(of: AttrInfo): Expr {
  const op = opsFor(of.type)[0] as Op;
  return conditionToExpr({ attr: of.id, op, value: defaultValue(of, op) });
}

/** D37's panel for a condition: what it reads, how it compares it, with what. */
export function ConditionFields({
  condition,
  reads,
  attributes,
  onChange,
}: {
  condition: Condition;
  /** What a condition can read: the attributes and the formulas. */
  reads: AttrInfo[];
  attributes: Attribute[];
  onChange: (e: Expr) => void;
}) {
  const t = useTranslations("Studio");
  const tr = useTranslations("RuleBuilder");
  const locale = useLocale();
  const id = useId();
  const of = reads.find((a) => a.id === condition.attr);
  const ops = opsFor(of?.type ?? "integer");
  const set = (next: Partial<Condition>) => onChange(conditionToExpr({ ...condition, ...next }));
  const attribute = attributes.find((a) => a.id === condition.attr);
  const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 6, useGrouping: "always" });
  return (
    <FieldGroup>
      <Field>
        <FieldLabel htmlFor={`${id}-attr`}>{t("attribute")}</FieldLabel>
        <NativeSelect
          id={`${id}-attr`}
          className="w-full"
          value={condition.attr}
          onChange={(e) => {
            const next = reads.find((a) => a.id === e.target.value);
            if (next) onChange(firstCondition(next));
          }}
        >
          {reads.map((a) => (
            <NativeSelectOption key={a.id} value={a.id}>
              {a.label ?? a.id}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </Field>
      <Field>
        <FieldLabel htmlFor={`${id}-op`}>{t("operator")}</FieldLabel>
        <NativeSelect
          id={`${id}-op`}
          className="w-full"
          value={condition.op}
          onChange={(e) => {
            const op = e.target.value as Op;
            onChange(conditionToExpr(withOp(condition, op, of)));
          }}
        >
          {(ops.includes(condition.op) ? ops : [condition.op, ...ops]).map((op) => (
            <NativeSelectOption key={op} value={op}>
              {t(`ops.${op}`)}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </Field>
      {of?.options && Array.isArray(condition.value) ? (
        <Options
          legend={t("value")}
          options={of.options}
          chosen={condition.value}
          onChange={(value) => set({ value })}
        />
      ) : (
        <Field>
          <FieldLabel htmlFor={`${id}-value`}>{t("value")}</FieldLabel>
          <ValueInput id={`${id}-value`} attr={of} condition={condition} onChange={(value) => set({ value })} />
          {attribute && "min" in attribute ? (
            <FieldDescription>
              {tr("range", {
                unit: attribute.type === "quantity" ? `${attribute.unit} · ` : "",
                min: number.format(attribute.min),
                max: number.format(attribute.max),
              })}
            </FieldDescription>
          ) : null}
        </Field>
      )}
    </FieldGroup>
  );
}

/** D37's panel for what a Rule does: how, to which attribute, with which values. */
export function ActionFields({
  action,
  attributes,
  words,
  onChange,
  fixed = false,
}: {
  action: RuleAction;
  attributes: AttrInfo[];
  words: ModelWords;
  onChange: (a: RuleAction) => void;
  /** What it does is chosen elsewhere: only the attributes it can be done to. */
  fixed?: boolean;
}) {
  const t = useTranslations("Studio");
  const id = useId();
  const target = attributes.find((a) => a.id === action.attr);
  if (!target) return null;
  const kinds = offeredKinds(target, action.do);
  const targets = fixed ? attributes.filter((a) => actionKinds(a).includes(action.do)) : attributes;
  const several = "values" in action && target.options;
  const one = "values" in action ? action.values[0] : "value" in action ? action.value : undefined;
  const say = (value: string | number | boolean) =>
    onChange(
      "values" in action ? { ...action, values: [value as string | boolean] } : ({ ...action, value } as RuleAction),
    );
  return (
    <FieldGroup>
      {fixed ? null : (
        <Field>
          <FieldLabel htmlFor={`${id}-do`}>{t("action")}</FieldLabel>
          <NativeSelect
            id={`${id}-do`}
            className="w-full"
            value={action.do}
            onChange={(e) => onChange(retype(action, e.target.value as ActionKind, target))}
          >
            {(kinds.includes(action.do) ? kinds : [action.do, ...kinds]).map((kind) => (
              <NativeSelectOption key={kind} value={kind}>
                {t(`actions.${kind}`)}
              </NativeSelectOption>
            ))}
          </NativeSelect>
          <FieldDescription>{t("obligeElsewhere")}</FieldDescription>
        </Field>
      )}
      <Field>
        <FieldLabel htmlFor={`${id}-attr`}>{t("attribute")}</FieldLabel>
        <NativeSelect
          id={`${id}-attr`}
          className="w-full"
          value={action.attr}
          onChange={(e) => {
            const next = attributes.find((a) => a.id === e.target.value);
            if (next) onChange(firstAction(next, action.do));
          }}
        >
          {targets.map((a) => (
            <NativeSelectOption key={a.id} value={a.id}>
              {a.label ?? a.id}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </Field>
      {several ? (
        <Options
          legend={t("values")}
          options={several}
          chosen={action.values.map(String)}
          onChange={(values) => onChange({ ...action, values })}
        />
      ) : one === undefined ? null : (
        <Field>
          <FieldLabel htmlFor={`${id}-value`}>{t("value")}</FieldLabel>
          {target.options || target.type === "boolean" ? (
            <NativeSelect
              id={`${id}-value`}
              className="w-full"
              value={String(one)}
              onChange={(e) => say(target.type === "boolean" ? e.target.value === "true" : e.target.value)}
            >
              {(target.options?.map((o) => o.id) ?? [true, false]).map((o) => (
                <NativeSelectOption key={String(o)} value={String(o)}>
                  {words.option(target.id, o)}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          ) : (
            <Input
              id={`${id}-value`}
              type={target.type === "string" ? "text" : "number"}
              step="any"
              value={String(one)}
              onChange={(e) => say(target.type === "string" ? e.target.value : Number(e.target.value))}
            />
          )}
        </Field>
      )}
    </FieldGroup>
  );
}

/** What a Rule can do to an attribute, of the kind asked when the attribute allows it. */
export function firstAction(target: AttrInfo, kind: ActionKind = "setDefault"): RuleAction {
  const kinds = actionKinds(target);
  const fits = kinds.includes(kind) ? kind : (kinds[0] as ActionKind);
  return retype({ do: "hide", attr: target.id }, fits, target);
}
