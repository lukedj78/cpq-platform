"use client";

import { Badge } from "@cpq-platform/ui/components/badge";
import { Button } from "@cpq-platform/ui/components/button";
import { Checkbox } from "@cpq-platform/ui/components/checkbox";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@cpq-platform/ui/components/field";
import { Input } from "@cpq-platform/ui/components/input";
import { NativeSelect, NativeSelectOption } from "@cpq-platform/ui/components/native-select";
import { ResponsiveDialog } from "@cpq-platform/ui/components/responsive-dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@cpq-platform/ui/components/table";
import { Textarea } from "@cpq-platform/ui/components/textarea";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { toKey } from "@/lib/model/keys";
import { Consequences } from "./consequences";
import { useStudio } from "./studio-context";

const TYPES = ["enum", "multiEnum", "boolean", "integer", "decimal", "quantity", "string"] as const;
type AttrType = (typeof TYPES)[number];

/** Attribute as the engine stores it (packages/engine/src/schema.ts). */
export interface Attribute {
  id: string;
  label?: string;
  module?: string;
  type: AttrType;
  required?: boolean;
  min?: number;
  max?: number;
  unit?: string;
  default?: unknown;
  options?: { id: string; label?: string; description?: string; swatch?: string; group?: string }[];
}

/** Wireframes D23 (list) and D5 (attribute and options editor). */
export function AttributesTab() {
  const t = useTranslations("Studio");
  const { draft, canEdit, apply, pending } = useStudio();
  const attributes = draft.document.model.attributes as Attribute[];
  const [editing, setEditing] = useState<Attribute | "new" | null>(null);
  const number = new Intl.NumberFormat(useLocale(), { maximumFractionDigits: 6, useGrouping: "always" });

  return (
    <div className="flex flex-col gap-4 py-4">
      {canEdit ? (
        <div>
          <Button onClick={() => setEditing("new")}>{t("add")}</Button>
        </div>
      ) : null}
      {attributes.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("none")}</p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("label")}</TableHead>
              <TableHead>{t("type")}</TableHead>
              <TableHead>{t("options")}</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {attributes.map((a) => (
              <TableRow key={a.id}>
                <TableCell>
                  <div className="flex flex-col">
                    <span className="font-medium">{a.label ?? a.id}</span>
                    <code className="font-mono text-xs text-muted-foreground">{a.id}</code>
                  </div>
                </TableCell>
                <TableCell>
                  <Badge variant="outline">{t(`types.${a.type}`)}</Badge>
                </TableCell>
                <TableCell>
                  <span className="text-sm text-muted-foreground">{describe(a, number)}</span>
                </TableCell>
                <TableCell className="text-right">
                  {canEdit ? (
                    <div className="flex justify-end gap-1">
                      <Button variant="ghost" size="sm" onClick={() => setEditing(a)}>
                        {t("edit")}
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={pending}
                        onClick={() => void apply({ type: "attribute.remove", id: a.id })}
                      >
                        {t("remove")}
                      </Button>
                    </div>
                  ) : null}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
      {editing ? (
        <AttributeDialog
          attribute={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
          onSave={async (a) => {
            const ok = await apply({ type: editing === "new" ? "attribute.add" : "attribute.update", attribute: a });
            if (ok) setEditing(null);
          }}
        />
      ) : null}
    </div>
  );
}

/** An attribute's proposed value as a field writes it; empty when there is none, or it is a list. */
export const proposedOf = (a: Attribute | null) =>
  a?.default === undefined || a.default === null || Array.isArray(a.default) ? "" : String(a.default);

/** What was written in that field, as the engine stores it. */
export function typedDefault(type: AttrType, value: string): unknown {
  const text = value.trim();
  if (!text) return undefined;
  if (type === "boolean") return text === "true";
  return type === "enum" || type === "string" ? text : Number(text);
}

function describe(a: Attribute, number: Intl.NumberFormat): string {
  if (a.options) return a.options.map((o) => o.label ?? o.id).join(", ");
  if (a.min !== undefined && a.max !== undefined)
    return `${number.format(a.min)}–${number.format(a.max)}${a.unit ? ` ${a.unit}` : ""}`;
  return "";
}

export function AttributeDialog({
  attribute,
  module,
  onClose,
  onSave,
}: {
  attribute: Attribute | null;
  /** The module a new attribute starts in. */
  module?: string;
  onClose: () => void;
  onSave: (a: Attribute) => Promise<void>;
}) {
  const t = useTranslations("Studio");
  const { draft, pending } = useStudio();
  const modules = draft.document.model.modules;
  const [label, setLabel] = useState(attribute?.label ?? "");
  const [inModule, setInModule] = useState((attribute ? attribute.module : module) ?? "");
  const [type, setType] = useState<AttrType>(attribute?.type ?? "enum");
  const [required, setRequired] = useState(attribute?.required ?? true);
  const [min, setMin] = useState(String(attribute?.min ?? 0));
  const [max, setMax] = useState(String(attribute?.max ?? 100));
  const [unit, setUnit] = useState(attribute?.unit ?? "mm");
  const [proposed, setProposed] = useState(proposedOf(attribute));
  const [options, setOptions] = useState((attribute?.options ?? []).map((o) => o.label ?? o.id).join("\n"));
  const id = attribute?.id ?? toKey(label);
  const numeric = type === "integer" || type === "decimal" || type === "quantity";
  const choice = type === "enum" || type === "multiEnum";
  // Keep the ids of options that still exist, so rules that point at them survive a rename.
  const previous = new Map((attribute?.options ?? []).map((o) => [o.label ?? o.id, o]));
  const listed = options
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => previous.get(l) ?? { id: toKey(l), label: l });

  function build(): Attribute {
    // An edit keeps what the form does not show: an option's description and colour sample.
    const { module: _module, ...kept } = attribute ?? {};
    // Several options at once are proposed by a Rule: here they stay as they are.
    const base = {
      ...kept,
      default: type === "multiEnum" ? attribute?.default : typedDefault(type, proposed),
      id,
      label: label.trim() || id,
      type,
      required,
      ...(inModule ? { module: inModule } : {}),
    };
    if (numeric) {
      const n = { ...base, min: Number(min), max: Number(max) };
      return type === "quantity" ? { ...n, unit: unit.trim() || "mm" } : n;
    }
    if (choice) {
      const ids = new Set(listed.map((o) => o.id));
      // A proposed value whose option is gone goes with it.
      const proposed = Array.isArray(base.default)
        ? base.default.filter((v) => ids.has(String(v)))
        : ids.has(String(base.default))
          ? base.default
          : undefined;
      return { ...base, options: listed, default: proposed };
    }
    return base;
  }

  return (
    <ResponsiveDialog open onOpenChange={(open) => (open ? null : onClose())} title={t("attributeTitle")}>
      <form
        className="pb-4"
        onSubmit={(e) => {
          e.preventDefault();
          void onSave(build());
        }}
      >
        <FieldGroup>
          <Field>
            <FieldLabel htmlFor="attr-label">{t("label")}</FieldLabel>
            <Input id="attr-label" required value={label} onChange={(e) => setLabel(e.target.value)} />
            <FieldDescription>
              {t("id")}: <code className="font-mono">{id || "…"}</code>
            </FieldDescription>
          </Field>
          <Field>
            <FieldLabel htmlFor="attr-type">{t("type")}</FieldLabel>
            <NativeSelect
              id="attr-type"
              value={type}
              disabled={attribute !== null}
              onChange={(e) => {
                setType(e.target.value as AttrType);
                setProposed("");
              }}
            >
              {TYPES.map((x) => (
                <NativeSelectOption key={x} value={x}>
                  {t(`types.${x}`)}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </Field>
          {modules.length ? (
            <Field>
              <FieldLabel htmlFor="attr-module">{t("module")}</FieldLabel>
              <NativeSelect id="attr-module" value={inModule} onChange={(e) => setInModule(e.target.value)}>
                <NativeSelectOption value="">{t("noModule")}</NativeSelectOption>
                {modules.map((m) => (
                  <NativeSelectOption key={m.id} value={m.id}>
                    {m.label ?? m.id}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            </Field>
          ) : null}
          {numeric ? (
            <div className="grid grid-cols-3 gap-3">
              <Field>
                <FieldLabel htmlFor="attr-min">{t("min")}</FieldLabel>
                <Input id="attr-min" type="number" required value={min} onChange={(e) => setMin(e.target.value)} />
              </Field>
              <Field>
                <FieldLabel htmlFor="attr-max">{t("max")}</FieldLabel>
                <Input id="attr-max" type="number" required value={max} onChange={(e) => setMax(e.target.value)} />
              </Field>
              {type === "quantity" ? (
                <Field>
                  <FieldLabel htmlFor="attr-unit">{t("unit")}</FieldLabel>
                  <Input id="attr-unit" value={unit} onChange={(e) => setUnit(e.target.value)} />
                </Field>
              ) : null}
            </div>
          ) : null}
          {choice ? (
            <Field>
              <FieldLabel htmlFor="attr-options">{t("options")}</FieldLabel>
              <Textarea id="attr-options" rows={5} value={options} onChange={(e) => setOptions(e.target.value)} />
              <FieldDescription>{t("optionsHelp")}</FieldDescription>
            </Field>
          ) : null}
          {type === "multiEnum" ? null : (
            <Field>
              <FieldLabel htmlFor="attr-default">{t("default")}</FieldLabel>
              {type === "enum" || type === "boolean" ? (
                <NativeSelect id="attr-default" value={proposed} onChange={(e) => setProposed(e.target.value)}>
                  <NativeSelectOption value="">{t("noDefault")}</NativeSelectOption>
                  {(type === "enum"
                    ? listed
                    : [
                        { id: "true", label: t("yes") },
                        { id: "false", label: t("no") },
                      ]
                  ).map((o) => (
                    <NativeSelectOption key={o.id} value={o.id}>
                      {o.label ?? o.id}
                    </NativeSelectOption>
                  ))}
                </NativeSelect>
              ) : (
                <Input
                  id="attr-default"
                  type={numeric ? "number" : "text"}
                  step={type === "integer" ? 1 : "any"}
                  min={numeric ? min : undefined}
                  max={numeric ? max : undefined}
                  value={proposed}
                  onChange={(e) => setProposed(e.target.value)}
                />
              )}
              <FieldDescription>{t("defaultHelp")}</FieldDescription>
            </Field>
          )}
          <Field orientation="horizontal">
            <Checkbox id="attr-required" checked={required} onCheckedChange={(v) => setRequired(v === true)} />
            <FieldLabel htmlFor="attr-required">{t("required")}</FieldLabel>
          </Field>
          <Consequences kind="attribute" element={label.trim() ? build() : null} isNew={!attribute} />
          <Button type="submit" disabled={pending || !id || (choice && listed.length === 0)}>
            {pending ? t("saving") : t("save")}
          </Button>
        </FieldGroup>
      </form>
    </ResponsiveDialog>
  );
}
