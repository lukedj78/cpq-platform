"use client";

import { type LocalizedText, textIn, withTextIn } from "@cpq-platform/engine";
import { Field, FieldGroup, FieldLabel } from "@cpq-platform/ui/components/field";
import { Input } from "@cpq-platform/ui/components/input";
import { NativeSelect, NativeSelectOption } from "@cpq-platform/ui/components/native-select";
import { Switch } from "@cpq-platform/ui/components/switch";
import { useLocale, useTranslations } from "next-intl";
import { useId, useState } from "react";
import type { ElementRef } from "@/lib/model/graph";
import { calledOf } from "@/lib/model/names";
import { type ActionKind, offeredKinds, retype } from "@/lib/model/rule-actions";
import { type Attribute, proposedOf, typedDefault } from "../../_components/attributes-tab";
import type { Constraint, Rule } from "../../_components/logic-tab";
import { useStudio } from "../../_components/studio-context";

/** Changes one element: `patch` gets it as it is when its turn comes, so two quick edits never undo each other. */
export type ChangeElement = <T extends { id: string }>(ref: ElementRef, patch: (now: T) => T) => Promise<boolean>;

/**
 * D3's panel: the fields a modeler retouches most, changed in place. Each one is a draft command when it is left, or
 * with Enter; what the engine refuses goes back to what it was. Conditions and options open the studio's own forms.
 */
export function ElementFields({ selected, change }: { selected: ElementRef; change: ChangeElement }) {
  const t = useTranslations("Studio");
  const locale = useLocale();
  const { draft } = useStudio();
  const model = draft.document.model;
  const set = <T extends { id: string }>(patch: (now: T) => T) => change<T>(selected, patch);
  const words = (text: LocalizedText | undefined, next: string) =>
    next ? { message: withTextIn(text, locale, next) } : {};

  const inModule = (now: string | undefined) =>
    model.modules.length ? (
      <Choice
        label={t("module")}
        value={now ?? ""}
        options={[
          { id: "", label: t("noModule") },
          ...model.modules.map((m) => ({ id: m.id, label: m.label ?? m.id })),
        ]}
        onCommit={(module) =>
          set<{ id: string; module?: string }>(({ module: _was, ...rest }) => ({
            ...rest,
            ...(module ? { module } : {}),
          }))
        }
      />
    ) : null;

  if (selected.kind === "module") {
    const module = model.modules.find((m) => m.id === selected.id);
    return module ? (
      <FieldGroup>
        <Line
          label={t("label")}
          value={calledOf(module)}
          required
          onCommit={(label) => set((now) => ({ ...now, label }))}
        />
      </FieldGroup>
    ) : null;
  }

  if (selected.kind === "formula") {
    const formula = model.formulas.find((f) => f.id === selected.id);
    return formula ? (
      <FieldGroup>
        <Line
          label={t("label")}
          value={calledOf(formula)}
          required
          onCommit={(label) => set((now) => ({ ...now, label }))}
        />
      </FieldGroup>
    ) : null;
  }

  if (selected.kind === "attribute") {
    const attribute = (model.attributes as Attribute[]).find((a) => a.id === selected.id);
    if (!attribute) return null;
    const limit = (field: "min" | "max") =>
      attribute[field] === undefined ? null : (
        <Line
          label={attribute.unit ? `${t(field)} (${attribute.unit})` : t(field)}
          type="number"
          value={String(attribute[field])}
          required
          onCommit={(v) => set<Attribute>((now) => ({ ...now, [field]: Number(v) }))}
        />
      );
    const propose = (value: string) => set<Attribute>((now) => ({ ...now, default: typedDefault(now.type, value) }));
    return (
      <FieldGroup>
        <Line
          label={t("label")}
          value={calledOf(attribute)}
          required
          onCommit={(label) => set<Attribute>((now) => ({ ...now, label }))}
        />
        {attribute.min === undefined ? null : (
          <div className="grid grid-cols-2 gap-3">
            {limit("min")}
            {limit("max")}
          </div>
        )}
        {inModule(attribute.module)}
        {attribute.type === "multiEnum" ? null : attribute.type === "enum" || attribute.type === "boolean" ? (
          <Choice
            label={t("default")}
            value={proposedOf(attribute)}
            options={[
              { id: "", label: t("noDefault") },
              ...(attribute.options?.map((o) => ({ id: o.id, label: o.label ?? o.id })) ?? [
                { id: "true", label: t("yes") },
                { id: "false", label: t("no") },
              ]),
            ]}
            onCommit={propose}
          />
        ) : (
          <Line
            label={t("default")}
            type={attribute.type === "string" ? "text" : "number"}
            value={proposedOf(attribute)}
            onCommit={propose}
          />
        )}
        <Required
          value={attribute.required !== false}
          onCommit={(required) => set<Attribute>((now) => ({ ...now, required }))}
        />
      </FieldGroup>
    );
  }

  if (selected.kind === "rule") {
    const rule = (model.rules as Rule[]).find((r) => r.id === selected.id);
    if (!rule) return null;
    const [action] = rule.actions;
    const target = (model.attributes as Attribute[]).find((a) => a.id === action?.attr);
    return (
      <FieldGroup>
        <Line
          label={t("label")}
          value={calledOf(rule)}
          required
          onCommit={(label) => set<Rule>((now) => ({ ...now, label }))}
        />
        <div className="grid grid-cols-2 gap-3">
          <Line
            label={t("priority")}
            type="number"
            step={1}
            value={String(rule.priority)}
            required
            onCommit={(v) => set<Rule>((now) => ({ ...now, priority: Math.trunc(Number(v)) }))}
          />
          {action && target && rule.actions.length === 1 ? (
            <Choice
              label={t("type")}
              value={action.do}
              options={offeredKinds(target, action.do).map((kind) => ({ id: kind, label: t(`actions.${kind}`) }))}
              onCommit={(kind) =>
                set<Rule>((now) => ({
                  ...now,
                  actions: now.actions.map((a) => retype(a, kind as ActionKind, target)),
                }))
              }
            />
          ) : null}
        </div>
        <Line
          label={t("message")}
          value={textIn(rule.message, locale) ?? ""}
          onCommit={(v) => set<Rule>(({ message, ...now }) => ({ ...now, ...words(message, v) }))}
        />
        {inModule(rule.module)}
      </FieldGroup>
    );
  }

  const constraint = (model.constraints as Constraint[]).find((c) => c.id === selected.id);
  return constraint ? (
    <FieldGroup>
      <Line
        label={t("label")}
        value={calledOf(constraint)}
        required
        onCommit={(label) => set<Constraint>((now) => ({ ...now, label }))}
      />
      <Choice
        label={t("severity")}
        value={constraint.severity}
        options={(["hard", "soft"] as const).map((s) => ({ id: s, label: t(`severities.${s}`) }))}
        onCommit={(severity) => set<Constraint>((now) => ({ ...now, severity: severity as Constraint["severity"] }))}
      />
      <Line
        label={t("message")}
        value={textIn(constraint.message, locale) ?? ""}
        required
        onCommit={(v) => set<Constraint>((now) => ({ ...now, message: withTextIn(now.message, locale, v) }))}
      />
      {inModule(constraint.module)}
    </FieldGroup>
  ) : null;
}

type LineProps = {
  label: string;
  value: string;
  type?: "text" | "number";
  step?: number;
  required?: boolean;
  onCommit: (value: string) => Promise<boolean>;
};

/** A field saved when it is left. A new value from outside (an undo) starts it again. */
function Line(props: LineProps) {
  return <LineInput key={props.value} {...props} />;
}

function LineInput({ label, value, type = "text", step, required, onCommit }: LineProps) {
  const id = useId();
  const [text, setText] = useState(value);
  const commit = async () => {
    const next = text.trim();
    // A field that must hold something, left empty, keeps what it had.
    if (next === value || (required && !next)) return setText(value);
    if (!(await onCommit(next))) setText(value);
  };
  return (
    <Field>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Input
        id={id}
        type={type}
        step={type === "number" ? (step ?? "any") : undefined}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onBlur={() => void commit()}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur();
          // Escape gives up the change without leaving the field.
          if (e.key === "Escape") setText(value);
        }}
      />
    </Field>
  );
}

function Choice({
  label,
  value,
  options,
  onCommit,
}: {
  label: string;
  value: string;
  options: { id: string; label: string }[];
  onCommit: (value: string) => Promise<boolean>;
}) {
  const id = useId();
  return (
    <Field>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <NativeSelect id={id} value={value} onChange={(e) => void onCommit(e.target.value)}>
        {options.map((o) => (
          <NativeSelectOption key={o.id} value={o.id}>
            {o.label}
          </NativeSelectOption>
        ))}
      </NativeSelect>
    </Field>
  );
}

function Required({ value, onCommit }: { value: boolean; onCommit: (value: boolean) => Promise<boolean> }) {
  const t = useTranslations("Studio");
  const id = useId();
  return (
    <Field orientation="horizontal" variant="switch">
      <FieldLabel htmlFor={id} variant="name" className="flex-1">
        {t("required")}
      </FieldLabel>
      <Switch id={id} checked={value} onCheckedChange={(c) => void onCommit(c)} />
    </Field>
  );
}
