"use client";

import type { AttributeState, DraftDocument, SelectionValue } from "@cpq-platform/engine";
import { FieldDescription } from "@cpq-platform/ui/components/field";
import { Icon } from "@cpq-platform/ui/components/icon";
import { Label } from "@cpq-platform/ui/components/label";
import { RadioGroup, RadioGroupItem } from "@cpq-platform/ui/components/radio-group";
import { Swatch } from "@cpq-platform/ui/components/swatch";
import { useTranslations } from "next-intl";
import { Fragment, type ReactNode } from "react";
import { takeBack } from "./asked";

type EnumAttr = Extract<DraftDocument["model"]["attributes"][number], { type: "enum" }>;

/** A choice of colours: the model gives at least one of its options a sample. */
export const hasSwatches = (def: EnumAttr) => def.options.some((o) => o.swatch);

/**
 * The options of a colour attribute as samples (board G27, step "Colore"), for the seller's configurator and the
 * widget alike. The samples and the groups are the model's data: this component knows no colour.
 */
export function SwatchOptions({
  def,
  state,
  selected,
  onChange,
  delta,
  alsoChanges = () => [],
  unavailable,
}: {
  def: EnumAttr;
  state: AttributeState;
  selected: SelectionValue | undefined;
  onChange: (v: string | undefined) => void;
  delta: (option: string) => string | null;
  /** The other choices an option would change, by name: it can still be picked (board G27). */
  alsoChanges?: (option: string) => string[];
  /** What to say of an option the other choices rule out. */
  unavailable: (option: string) => ReactNode;
}) {
  const t = useTranslations("Configure");
  const value = (selected ?? state.value ?? "") as string;
  const groups = [...new Set(def.options.map((o) => o.group))];
  return (
    <>
      <RadioGroup
        aria-label={def.label ?? def.id}
        value={value}
        onValueChange={(v) => onChange(v as string)}
        variant="swatches"
      >
        {groups.map((group) => (
          <Fragment key={group ?? ""}>
            {group ? <p className="col-span-full text-caption text-muted-foreground">{group}</p> : null}
            {def.options
              .filter((o) => o.group === group)
              .map((o) => {
                const also = value === o.id ? [] : alsoChanges(o.id);
                const allowed = (state.options?.find((x) => x.id === o.id)?.allowed ?? true) || also.length > 0;
                const cost = allowed ? delta(o.id) : null;
                const description = o.description ? `${def.id}-${o.id}-desc` : undefined;
                return (
                  <Label
                    key={o.id}
                    variant="option"
                    // Picking the proposed option makes it a choice (board G26): the radio group alone sees no change.
                    onClick={(e) => {
                      if (value !== o.id) return;
                      if (allowed && selected === undefined) onChange(o.id);
                      else takeBack(e, def, () => onChange(undefined));
                    }}
                  >
                    {/* On a phone the words go under the sample, so the price keeps to one line. */}
                    <span className="flex items-start gap-2.5 max-md:flex-wrap">
                      <Swatch color={o.swatch} />
                      <span className="flex min-w-0 flex-1 flex-col items-start max-md:order-last max-md:basis-full">
                        <span className="font-medium">{o.label ?? o.id}</span>
                        {o.description ? (
                          <span id={description} className="text-caption text-muted-foreground">
                            {o.description}
                          </span>
                        ) : null}
                        {cost ? (
                          <span className="font-mono text-caption text-muted-foreground tabular-nums">{cost}</span>
                        ) : null}
                        {also.length > 0 ? (
                          <span className="flex items-start gap-1.5 text-caption text-warning">
                            <Icon name="triangle-alert" />
                            {t("alsoChanges", { fields: also.join(", ") })}
                          </span>
                        ) : null}
                        {allowed ? null : unavailable(o.id)}
                      </span>
                      <RadioGroupItem
                        variant="check"
                        className="max-md:ms-auto"
                        value={o.id}
                        disabled={!allowed && value !== o.id}
                        aria-label={o.label ?? o.id}
                        aria-describedby={description}
                      />
                    </span>
                  </Label>
                );
              })}
          </Fragment>
        ))}
      </RadioGroup>
      <FieldDescription size="hint">{t("swatchNote")}</FieldDescription>
    </>
  );
}
