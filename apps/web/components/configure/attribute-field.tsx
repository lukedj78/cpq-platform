"use client";

import type { AttributeState, DraftDocument, Explanation, SelectionValue } from "@cpq-platform/engine";
import { Badge } from "@cpq-platform/ui/components/badge";
import { Button } from "@cpq-platform/ui/components/button";
import { Checkbox } from "@cpq-platform/ui/components/checkbox";
import { Field, FieldDescription, FieldLabel, FieldLegend, FieldSet } from "@cpq-platform/ui/components/field";
import { Icon } from "@cpq-platform/ui/components/icon";
import { Input } from "@cpq-platform/ui/components/input";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from "@cpq-platform/ui/components/item";
import { Label } from "@cpq-platform/ui/components/label";
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from "@cpq-platform/ui/components/popover";
import { RadioGroup, RadioGroupItem } from "@cpq-platform/ui/components/radio-group";
import { ResponsiveDialog } from "@cpq-platform/ui/components/responsive-dialog";
import { Switch } from "@cpq-platform/ui/components/switch";
import { useIsMobile } from "@cpq-platform/ui/hooks/use-mobile";
import { useLocale, useTranslations } from "next-intl";
import { useRef, useState } from "react";
import { readNumber } from "@/lib/model/number";
import { takeBack } from "./asked";
import { MeasureSlider } from "./measure-slider";
import { hasSwatches, SwatchOptions } from "./swatch-options";

/*
 * One field per attribute of a published model, as the engine leaves it, for the widget on the customer's site
 * (board H1). The same fields as the seller's configurator (board G2), which still keeps its own copy: it moves
 * here the next time its page is checked against its board.
 */

export type Attr = DraftDocument["model"]["attributes"][number];

/** A rule's or a constraint's id as people read it: r_07 → R-07. */
export const ruleCode = (id: string) => id.toUpperCase().replaceAll("_", "-");

export type FieldProps = {
  def: Attr;
  state: AttributeState;
  selected: SelectionValue | undefined;
  onChange: (v: SelectionValue | undefined) => void;
  why: (b: Explanation | "selected-other" | undefined) => string;
  number: (n: number) => string;
  /**
   * Whether a measure's range names the rule that narrows it. The seller sees which; a customer on the site only the
   * range, since a rule's wording is the model's own.
   */
  named?: boolean;
  /** Board H6: what the person can change to have an option that is out of reach, and who worked it out. */
  wayTo?: (id: string, option: string) => WayTo | null;
  organizationName?: string;
};

export interface WayTo {
  gives: { label: string; to: string; number: boolean }[];
  apply: () => void;
}

/**
 * A number. At rest it reads as the boards write a measure, grouped and with its unit ("4.000 mm"); while someone
 * types in it, it holds the bare digits. Under it, the slider and the range the other choices leave it.
 */
export function NumberField({ def, state, selected, onChange, why, number, named = true }: FieldProps) {
  const t = useTranslations("Configure");
  // What is being typed, as typed (null at rest): a half-typed number is never thrown away.
  const [draft, setDraft] = useState<string | null>(null);
  const before = useRef<SelectionValue | undefined>(undefined);
  const locale = useLocale();
  // Where the slider's thumb is while it is dragged.
  const [slid, setSlid] = useState<number | null>(null);
  const label = def.label ?? def.id;
  const unit = def.type === "quantity" ? def.unit : "";
  const source =
    selected === undefined && state.source && state.source !== "user"
      ? t(state.source === "default" ? "proposed" : state.source)
      : null;
  const r = state.range;
  const limit = r?.maxBecause ?? r?.minBecause;
  const bare = typeof selected === "number" ? String(selected) : "";
  const range = r ? { min: number(r.min), max: `${number(r.max)}${unit ? ` ${unit}` : ""}` } : { min: "", max: "" };
  const written = (n: number) => `${number(n)}${unit ? ` ${unit}` : ""}`;
  const past = !r || typeof selected !== "number" ? null : selected > r.max ? "max" : selected < r.min ? "min" : null;
  const shown = slid !== null ? written(slid) : (draft ?? (typeof selected === "number" ? written(selected) : ""));
  return (
    <Field data-invalid={past ? true : undefined}>
      <FieldLabel htmlFor={def.id}>
        {label} {source ? <Badge variant="outline">{source}</Badge> : null}
      </FieldLabel>
      <Input
        id={def.id}
        aria-invalid={past ? true : undefined}
        // Named by the attribute alone, without the "proposed" badge of its label (ADR 0019).
        aria-label={label}
        type="text"
        inputMode="decimal"
        autoComplete="off"
        // A proposed measure reads as a chosen one does ("4.000 mm"), only greyed.
        placeholder={typeof state.value === "number" ? `${number(state.value)}${unit ? ` ${unit}` : ""}` : undefined}
        value={shown}
        onFocus={() => {
          before.current = selected;
          setDraft(bare);
        }}
        onBlur={() => setDraft(null)}
        onChange={(e) => {
          setDraft(e.target.value);
          // What is typed on the way to a number (1, 10, 100 of 1000) is nobody's choice: turned down, it leaves the
          // measure, and its price, as they were.
          const n = readNumber(e.target.value, locale);
          if (n === undefined) onChange(undefined);
          else if (Number.isFinite(n)) {
            if (draft !== null && r && (n < r.min || n > r.max)) onChange(before.current);
            onChange(n);
          }
        }}
      />
      <MeasureSlider
        def={def}
        range={r}
        value={slid ?? selected ?? state.value}
        onSlide={setSlid}
        onChange={onChange}
      />
      {r && past ? (
        <FieldDescription size="hint" tone="destructive" role="alert">
          {t(past === "max" ? "overMax" : "underMin", { limit: written(r[past]) })}{" "}
          {why(past === "max" ? r.maxBecause : r.minBecause)}
        </FieldDescription>
      ) : r ? (
        <FieldDescription size="hint">
          <span className="max-md:hidden">{t("rangeHint", range)}</span>
          <span className="md:hidden">{t("rangeHintShort", range)}</span>
          {limit && named ? ` · ${t("limitedBy", { message: why(limit) })}` : ""}
        </FieldDescription>
      ) : null}
    </Field>
  );
}

export function AttributeField(
  props: FieldProps & {
    delta: (option: string) => string | null;
    /**
     * Whether the question shows its name on a phone too. Alone on its step it doesn't: the step's name above says it
     * (board H1, phone). With others beside it, each needs its own, or the second group reads as more of the first.
     */
    titled?: boolean;
  },
) {
  const { def, state, selected, onChange, why, delta, titled = false, wayTo, organizationName } = props;
  const t = useTranslations("Configure");
  const label = def.label ?? def.id;
  const source =
    selected === undefined && state.source && state.source !== "user"
      ? t(state.source === "default" ? "proposed" : state.source)
      : null;

  if (def.type === "enum") {
    const value = (selected ?? state.value ?? "") as string;
    return (
      <FieldSet>
        <FieldLegend variant="label" className={titled ? undefined : "max-md:sr-only"}>
          {label} {source ? <Badge variant="outline">{source}</Badge> : null}
        </FieldLegend>
        {/* Named by the attribute alone: the "proposed" badge in the legend is not part of its name (ADR 0019). */}
        {hasSwatches(def) ? (
          <SwatchOptions
            def={def}
            state={state}
            selected={selected}
            onChange={onChange}
            delta={delta}
            unavailable={(id) => (
              <Why
                option={def.options.find((o) => o.id === id)?.label ?? id}
                reason={why(state.options?.find((o) => o.id === id)?.because)}
                way={() => wayTo?.(def.id, id) ?? null}
                organizationName={organizationName}
              />
            )}
          />
        ) : (
          <RadioGroup aria-label={label} value={value} onValueChange={(v) => onChange(v as string)} variant="options">
            {def.options.map((o) => {
              const opt = state.options?.find((x) => x.id === o.id);
              const allowed = opt?.allowed ?? true;
              const cost = allowed ? delta(o.id) : null;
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
                  <span className="flex items-center gap-2">
                    {/* Named by the option's own words, so a screen reader or an agent (ADR 0019) picks "Due ante", not the
                      whole card; the description stays as its description. */}
                    <RadioGroupItem
                      variant="check"
                      value={o.id}
                      disabled={!allowed && value !== o.id}
                      aria-label={o.label ?? o.id}
                      aria-describedby={o.description ? `${def.id}-${o.id}-desc` : undefined}
                    />
                    <span className="flex-1 font-medium">{o.label ?? o.id}</span>
                    {allowed ? null : <Icon name="lock" />}
                  </span>
                  {o.description ? (
                    <span id={`${def.id}-${o.id}-desc`} className="text-caption text-muted-foreground">
                      {o.description}
                    </span>
                  ) : null}
                  {allowed ? (
                    cost ? (
                      <span className="font-mono text-caption text-muted-foreground tabular-nums">{cost}</span>
                    ) : null
                  ) : (
                    <Why
                      option={o.label ?? o.id}
                      reason={why(opt?.because)}
                      way={() => wayTo?.(def.id, o.id) ?? null}
                      organizationName={organizationName}
                    />
                  )}
                </Label>
              );
            })}
          </RadioGroup>
        )}
      </FieldSet>
    );
  }

  if (def.type === "multiEnum") {
    const value = (selected ?? state.value ?? []) as string[];
    return (
      <FieldSet>
        <FieldLegend variant="label">{label}</FieldLegend>
        {def.options.map((o) => {
          const opt = state.options?.find((x) => x.id === o.id);
          const on = value.includes(o.id);
          const allowed = (opt?.allowed ?? true) || on;
          return (
            <Field key={o.id} orientation="horizontal">
              <Checkbox
                id={`${def.id}-${o.id}`}
                checked={on}
                disabled={!allowed}
                onCheckedChange={(c) => onChange(c ? [...value, o.id] : value.filter((x) => x !== o.id))}
              />
              <FieldLabel htmlFor={`${def.id}-${o.id}`}>
                {o.label ?? o.id}
                {allowed ? null : <span className="font-normal text-muted-foreground"> · {why(opt?.because)}</span>}
              </FieldLabel>
            </Field>
          );
        })}
      </FieldSet>
    );
  }

  if (def.type === "boolean") {
    const value = (selected ?? state.value ?? false) as boolean;
    const blocked = state.options?.find((x) => x.id === !value && !x.allowed);
    const because = blocked?.because;
    // A switch a rule holds: the lock, the rule's words and its code.
    const ruled = because && because !== "selected-other" && because.kind !== "lookahead" ? because : undefined;
    return (
      // On a phone a switch a rule holds stays out of the way (board G2): the price still says it.
      <Item variant="outline" size="sm" className={blocked ? "max-md:hidden" : undefined}>
        {blocked ? (
          <ItemMedia tone="info">
            <Icon name="lock" />
          </ItemMedia>
        ) : null}
        <ItemContent>
          <ItemTitle>
            {label} {source && !blocked ? <Badge variant="outline">{source}</Badge> : null}
          </ItemTitle>
          {blocked ? (
            <ItemDescription size="detail">
              {why(because)}
              {ruled ? ` · ${t("ruleRef", { code: ruleCode(ruled.id) })}` : ""}
            </ItemDescription>
          ) : null}
        </ItemContent>
        <ItemActions>
          <Switch aria-label={label} checked={value} readOnly={Boolean(blocked)} onCheckedChange={(c) => onChange(c)} />
        </ItemActions>
      </Item>
    );
  }

  if (def.type === "string")
    return (
      <Field>
        <FieldLabel htmlFor={def.id}>{label}</FieldLabel>
        <Input id={def.id} value={(selected as string) ?? ""} onChange={(e) => onChange(e.target.value)} />
      </Field>
    );

  return <NumberField {...props} />;
}

/**
 * Board H6: why an option is out of reach, in the rule's own words, and the smallest change that brings it back, one
 * press away. Beside the option on a computer, a drawer on a phone.
 */
function Why({
  option,
  reason,
  way,
  organizationName,
}: {
  option: string;
  reason: string;
  /** Asked of the engine only once the person opens it. */
  way: () => WayTo | null;
  organizationName: string | undefined;
}) {
  const t = useTranslations("Configure");
  const phone = useIsMobile();
  const [open, setOpen] = useState(false);
  const found = open ? way() : null;
  const words = (
    <>
      <p className="text-body text-secondary-foreground">{reason}</p>
      {found?.gives.length ? (
        <Item variant="outline" size="sm">
          <ItemContent>
            {found.gives.map((g) => (
              <span key={g.label} className="text-body">
                {t(g.to === "" ? "wayAgain" : g.number ? "wayNumber" : "wayOther", { label: g.label, value: g.to })}
              </span>
            ))}
          </ItemContent>
          <ItemActions>
            <Button
              variant="outline"
              onClick={() => {
                found.apply();
                setOpen(false);
              }}
            >
              {t("wayApply")}
            </Button>
          </ItemActions>
        </Item>
      ) : null}
      {organizationName ? (
        <p className="text-caption text-muted-foreground">{t("workedOut", { organization: organizationName })}</p>
      ) : null}
    </>
  );
  const trigger = (
    <>
      <Icon name="circle-help" />
      {t("whyUnavailable")}
    </>
  );
  return (
    // The option's label is around it: a press in here is not a press on the option.
    // biome-ignore lint/a11y/noStaticElementInteractions: it only stops the press from going further
    // biome-ignore lint/a11y/useKeyWithClickEvents: it only stops the press from going further
    <span className="flex" onClick={(e) => e.stopPropagation()}>
      {phone ? (
        <>
          <Button variant="link" size="inline" className="self-start" onClick={() => setOpen(true)}>
            {trigger}
          </Button>
          <ResponsiveDialog open={open} onOpenChange={setOpen} title={t("whyTitle")} closeLabel={t("close")}>
            {words}
          </ResponsiveDialog>
        </>
      ) : (
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger render={<Button variant="link" size="inline" className="self-start" />}>
            {trigger}
          </PopoverTrigger>
          <PopoverContent size="panel" gap={10}>
            <PopoverTitle size="body">{t("whyTitleOf", { option })}</PopoverTitle>
            {words}
          </PopoverContent>
        </Popover>
      )}
    </span>
  );
}
