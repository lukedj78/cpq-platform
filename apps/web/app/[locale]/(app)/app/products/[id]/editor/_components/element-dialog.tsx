"use client";

import { Button } from "@cpq-platform/ui/components/button";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@cpq-platform/ui/components/field";
import { Input } from "@cpq-platform/ui/components/input";
import { NativeSelect, NativeSelectOption } from "@cpq-platform/ui/components/native-select";
import { ResponsiveDialog } from "@cpq-platform/ui/components/responsive-dialog";
import { useTranslations } from "next-intl";
import { useState } from "react";
import type { ElementKind, ElementRef } from "@/lib/model/graph";
import { toKey } from "@/lib/model/keys";
import { type Attribute, AttributeDialog } from "../../_components/attributes-tab";
import type { AttrInfo } from "../../_components/condition-builder";
import { Refused } from "../../_components/consequences";
import { FormulaDialog } from "../../_components/formula-editor";
import { type Constraint, ConstraintDialog, type Rule, RuleDialog } from "../../_components/logic-tab";
import { NewLogicDialog } from "../../_components/new-logic-dialog";
import { useStudio } from "../../_components/studio-context";

/** An element to change (`id`), or a new one of that kind, in this module when it is an attribute. */
export interface EditTarget {
  kind: ElementKind;
  id?: string;
  module?: string;
  /** A new Rule or Constraint drawn between two elements. */
  link?: { from: string; to: string };
}

/** The studio's own forms, opened from the map: every change is one of the draft's commands (ADR 0004). */
export function ElementDialog({
  target,
  onClose,
  onSaved,
}: {
  target: EditTarget;
  onClose: () => void;
  onSaved: (ref: ElementRef) => void;
}) {
  const { draft, apply } = useStudio();
  const model = draft.document.model;
  const verb = target.id === undefined ? "add" : "update";
  const save = async (element: { id: string }) => {
    if (await apply({ type: `${target.kind}.${verb}`, [target.kind]: element }))
      onSaved({ kind: target.kind, id: element.id });
  };
  const find = <T extends { id: string }>(list: readonly T[]) => list.find((x) => x.id === target.id) ?? null;
  const attributes = model.attributes as AttrInfo[];
  switch (target.kind) {
    case "module":
      return <ModuleDialog module={find(model.modules)} onClose={onClose} onSave={save} />;
    case "attribute":
      return (
        <AttributeDialog
          attribute={find(model.attributes as Attribute[])}
          module={target.module}
          onClose={onClose}
          onSave={save}
        />
      );
    case "rule":
    case "constraint": {
      const rule = model.rules.find((x) => x.id === target.id) as Rule | undefined;
      const constraint = model.constraints.find((x) => x.id === target.id) as Constraint | undefined;
      if (rule && target.kind === "rule")
        return <RuleDialog rule={rule} attributes={attributes} onClose={onClose} onSave={save} />;
      if (constraint && target.kind === "constraint")
        return <ConstraintDialog constraint={constraint} onClose={onClose} onSave={save} />;
      return (
        <NewLogicDialog
          link={target.link}
          start={target.kind === "rule" ? "propose" : "oblige"}
          onClose={onClose}
          onSave={async (kind, element) => {
            if (await apply({ type: `${kind}.add`, [kind]: element })) onSaved({ kind, id: element.id });
          }}
        />
      );
    }
    case "formula":
      return (
        <FormulaDialog
          formula={find(model.formulas)}
          onClose={onClose}
          onSave={async (formula) => {
            const ok = await apply({ type: `formula.${verb}`, formula });
            if (ok) onSaved({ kind: "formula", id: formula.id });
            return ok;
          }}
        />
      );
  }
}

interface Module {
  id: string;
  label?: string;
  toggle?: string;
}

function ModuleDialog({
  module,
  onClose,
  onSave,
}: {
  module: Module | null;
  onClose: () => void;
  onSave: (m: Module) => Promise<void>;
}) {
  const t = useTranslations("Studio");
  const tm = useTranslations("Map");
  const { draft, pending } = useStudio();
  const switches = draft.document.model.attributes.filter((a) => a.type === "boolean");
  const [label, setLabel] = useState(module?.label ?? "");
  const [toggle, setToggle] = useState(module?.toggle ?? "");
  const id = module?.id ?? toKey(label);
  return (
    <ResponsiveDialog open onOpenChange={(open) => (open ? null : onClose())} title={tm("kind.module")}>
      <form
        className="pb-4"
        onSubmit={(e) => {
          e.preventDefault();
          void onSave({ id, label: label.trim() || id, ...(toggle ? { toggle } : {}) });
        }}
      >
        <FieldGroup>
          <Field>
            <FieldLabel htmlFor="module-label">{t("label")}</FieldLabel>
            <Input id="module-label" required value={label} onChange={(e) => setLabel(e.target.value)} />
            <FieldDescription>
              {t("id")}: <code className="font-mono">{id || "…"}</code>
            </FieldDescription>
          </Field>
          {switches.length ? (
            <Field>
              <FieldLabel htmlFor="module-toggle">{tm("toggledBy")}</FieldLabel>
              <NativeSelect id="module-toggle" value={toggle} onChange={(e) => setToggle(e.target.value)}>
                <NativeSelectOption value="">{tm("alwaysOn")}</NativeSelectOption>
                {switches.map((a) => (
                  <NativeSelectOption key={a.id} value={a.id}>
                    {a.label ?? a.id}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            </Field>
          ) : null}
          <Refused />
          <Button type="submit" disabled={pending || !id}>
            {pending ? t("saving") : t("save")}
          </Button>
        </FieldGroup>
      </form>
    </ResponsiveDialog>
  );
}
