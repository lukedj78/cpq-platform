"use client";

import type { AttributeState, DraftDocument, Selections, SelectionValue } from "@cpq-platform/engine";
import { Checkbox } from "@cpq-platform/ui/components/checkbox";
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@cpq-platform/ui/components/field";
import { Input } from "@cpq-platform/ui/components/input";
import { NativeSelect, NativeSelectOption } from "@cpq-platform/ui/components/native-select";
import { useLocale, useTranslations } from "next-intl";
import type { ModelWords } from "../../editor/_components/use-model-words";

type Attribute = DraftDocument["model"]["attributes"][number];

/** D42's left column: the attributes as a customer would fill them in; what the engine excludes cannot be chosen. */
export function ValuesForm({
  attributes,
  states,
  selections,
  words,
  onChange,
}: {
  attributes: Attribute[];
  states: Map<string, AttributeState>;
  selections: Selections;
  words: ModelWords;
  onChange: (id: string, value: SelectionValue | undefined) => void;
}) {
  const t = useTranslations("SimulateMap");
  const locale = useLocale();
  const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 6, useGrouping: "always" });
  return (
    <FieldGroup>
      {attributes.map((a) => {
        const state = states.get(a.id);
        if (!state || state.active === false || state.hidden) return null;
        const id = `sim-${a.id}`;
        const label = a.label ?? a.id;
        const chosen = selections[a.id];
        // What the engine settles by itself, said in the empty choice.
        const own = chosen === undefined ? state.value : undefined;
        if (a.type === "multiEnum") {
          const values = Array.isArray(chosen) ? chosen : [];
          return (
            <FieldSet key={a.id}>
              <FieldLegend variant="label">{label}</FieldLegend>
              {a.options.map((o) => (
                <Field key={o.id} orientation="horizontal">
                  <Checkbox
                    id={`${id}-${o.id}`}
                    checked={values.includes(o.id)}
                    disabled={!values.includes(o.id) && state.options?.find((x) => x.id === o.id)?.allowed === false}
                    onCheckedChange={(on) => {
                      const next = on === true ? [...values, o.id] : values.filter((v) => v !== o.id);
                      onChange(a.id, next.length ? next : undefined);
                    }}
                  />
                  <FieldLabel htmlFor={`${id}-${o.id}`}>{o.label ?? o.id}</FieldLabel>
                </Field>
              ))}
            </FieldSet>
          );
        }
        if (a.type === "enum" || a.type === "boolean") {
          const options = a.type === "enum" ? a.options.map((o) => o.id) : [true, false];
          const shut = (o: string | boolean) => state.options?.find((x) => x.id === o)?.allowed === false;
          return (
            <Field key={a.id}>
              <FieldLabel htmlFor={id}>{label}</FieldLabel>
              <NativeSelect
                id={id}
                className="w-full"
                value={chosen === undefined ? "" : String(chosen)}
                onChange={(e) => {
                  const v = e.target.value;
                  onChange(a.id, v === "" ? undefined : a.type === "boolean" ? v === "true" : v);
                }}
              >
                <NativeSelectOption value="">
                  {typeof own === "string" || typeof own === "boolean"
                    ? t("auto", { value: words.option(a.id, own) })
                    : t("choose")}
                </NativeSelectOption>
                {options.map((o) => (
                  <NativeSelectOption key={String(o)} value={String(o)} disabled={shut(o) && chosen !== o}>
                    {words.option(a.id, o)}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            </Field>
          );
        }
        if (a.type === "string")
          return (
            <Field key={a.id}>
              <FieldLabel htmlFor={id}>{label}</FieldLabel>
              <Input
                id={id}
                value={typeof chosen === "string" ? chosen : ""}
                onChange={(e) => onChange(a.id, e.target.value || undefined)}
              />
            </Field>
          );
        const unit = a.type === "quantity" ? ` ${a.unit}` : "";
        return (
          <Field key={a.id}>
            <FieldLabel htmlFor={id}>{label}</FieldLabel>
            <Input
              id={id}
              type="number"
              step="any"
              placeholder={typeof own === "number" ? number.format(own) : undefined}
              value={typeof chosen === "number" ? String(chosen) : ""}
              onChange={(e) =>
                onChange(
                  a.id,
                  e.target.value === "" || Number.isNaN(Number(e.target.value)) ? undefined : Number(e.target.value),
                )
              }
            />
            {state.range ? (
              <FieldDescription>
                {t("range", { min: number.format(state.range.min), max: number.format(state.range.max) })}
                {unit}
              </FieldDescription>
            ) : null}
          </Field>
        );
      })}
    </FieldGroup>
  );
}
