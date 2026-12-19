"use client";

import {
  type AttributeState,
  availableValues,
  compile,
  type DraftDocument,
  type Explanation,
  evaluate,
  price,
  type Selections,
  type SelectionValue,
} from "@cpq-platform/engine";
import { Badge } from "@cpq-platform/ui/components/badge";
import { Button } from "@cpq-platform/ui/components/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@cpq-platform/ui/components/card";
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
import { RadioGroup, RadioGroupItem } from "@cpq-platform/ui/components/radio-group";
import { Separator } from "@cpq-platform/ui/components/separator";
import { Switch } from "@cpq-platform/ui/components/switch";
import { useLocale, useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { formatMinor } from "@/lib/model/money";

type Attr = DraftDocument["model"]["attributes"][number];

/**
 * Wireframes G2 and G3. The engine runs here, in the browser, on the published version: every
 * choice shows at once what is still allowed and why the rest is not. The quote is computed again
 * on the server from the saved version (the engine decides there too).
 */
export function Configurator({
  productName,
  versionNumber,
  document,
  today,
}: {
  productName: string;
  versionNumber: number;
  document: DraftDocument;
  today: string;
}) {
  const t = useTranslations("Configure");
  const st = useTranslations("Studio");
  const locale = useLocale();
  const cm = useMemo(() => compile(document.model), [document]);
  const [selections, setSelections] = useState<Selections>({});
  const domain = useMemo(() => availableValues(cm, selections), [cm, selections]);
  const evaluation = useMemo(() => evaluate(cm, selections), [cm, selections]);
  const quote = useMemo(
    () => price(cm, document.priceLists, selections, { date: today }),
    [cm, document, selections, today],
  );
  const defs = new Map(document.model.attributes.map((a) => [a.id, a]));
  const labelOf = (id: string) => defs.get(id)?.label ?? id;

  const set = (id: string, v: SelectionValue | undefined) =>
    setSelections((s) => {
      const next = { ...s };
      if (v === undefined || v === "" || (typeof v === "number" && Number.isNaN(v))) delete next[id];
      else next[id] = v;
      return next;
    });

  const why = (b: Explanation | "selected-other" | undefined) =>
    b === undefined
      ? ""
      : b === "selected-other"
        ? t("selectedOther")
        : b.kind === "lookahead"
          ? t("lookahead")
          : b.message;

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-6 py-10">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-medium">{productName}</h1>
          <p className="text-sm text-muted-foreground">{t("version", { number: versionNumber })}</p>
        </div>
        <Button variant="ghost" onClick={() => setSelections({})}>
          {t("reset")}
        </Button>
      </header>
      <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
        <FieldGroup>
          {domain.attributes
            .filter((a) => a.active !== false && !a.hidden)
            .map((a) => {
              const def = defs.get(a.id);
              if (!def) return null;
              return (
                <AttributeField
                  key={a.id}
                  def={def}
                  state={a}
                  selected={selections[a.id]}
                  onChange={(v) => set(a.id, v)}
                  why={why}
                />
              );
            })}
        </FieldGroup>

        <div className="flex flex-col gap-4">
          <Card>
            <CardHeader>
              <CardTitle>{t("status")}</CardTitle>
              <CardDescription>
                <Badge
                  variant={
                    evaluation.status === "invalid"
                      ? "destructive"
                      : evaluation.status === "incomplete"
                        ? "outline"
                        : "secondary"
                  }
                >
                  {st(`statuses.${evaluation.status}`)}
                </Badge>
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex flex-col gap-2 text-sm">
                {evaluation.missing.length ? (
                  <p className="text-muted-foreground">
                    {t("missing", { list: evaluation.missing.map(labelOf).join(", ") })}
                  </p>
                ) : null}
                {evaluation.violations.map((v) => (
                  <p key={`v-${v.id}`} className="text-destructive">
                    {v.kind === "lookahead" ? t("lookahead") : v.message}
                  </p>
                ))}
                {evaluation.warnings.map((w) => (
                  <p key={`w-${w.id}`} className="text-muted-foreground">
                    {w.message}
                  </p>
                ))}
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>{t("price")}</CardTitle>
            </CardHeader>
            <CardContent>
              {quote.ok ? (
                <div className="flex flex-col gap-2 text-sm">
                  {quote.lines.map((l) => (
                    <div key={l.id} className="flex justify-between gap-4">
                      <span>{l.label}</span>
                      <span className="font-mono tabular-nums">{formatMinor(l.amount, quote.currency, locale)}</span>
                    </div>
                  ))}
                  <Separator />
                  <div className="flex justify-between gap-4">
                    <span>{t("net")}</span>
                    <span className="font-mono tabular-nums">{formatMinor(quote.net, quote.currency, locale)}</span>
                  </div>
                  <div className="flex justify-between gap-4 text-muted-foreground">
                    <span>{t("vat")}</span>
                    <span className="font-mono tabular-nums">{formatMinor(quote.vat, quote.currency, locale)}</span>
                  </div>
                  <div className="flex justify-between gap-4 font-medium">
                    <span>{t("gross")}</span>
                    <span className="font-mono tabular-nums">{formatMinor(quote.gross, quote.currency, locale)}</span>
                  </div>
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">{t("priceUnavailable")}</p>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </main>
  );
}

function AttributeField({
  def,
  state,
  selected,
  onChange,
  why,
}: {
  def: Attr;
  state: AttributeState;
  selected: SelectionValue | undefined;
  onChange: (v: SelectionValue | undefined) => void;
  why: (b: Explanation | "selected-other" | undefined) => string;
}) {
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
        <FieldLegend variant="label">
          {label} {source ? <Badge variant="outline">{source}</Badge> : null}
        </FieldLegend>
        <RadioGroup value={value} onValueChange={(v) => onChange(v as string)}>
          {def.options.map((o) => {
            const opt = state.options?.find((x) => x.id === o.id);
            const allowed = opt?.allowed ?? true;
            const reason = allowed ? "" : why(opt?.because);
            return (
              <Field key={o.id} orientation="horizontal" data-disabled={allowed ? undefined : true}>
                <RadioGroupItem value={o.id} id={`${def.id}-${o.id}`} disabled={!allowed && selected !== o.id} />
                <FieldLabel htmlFor={`${def.id}-${o.id}`}>
                  {o.label ?? o.id}
                  {reason ? <span className="font-normal text-muted-foreground"> · {reason}</span> : null}
                </FieldLabel>
              </Field>
            );
          })}
        </RadioGroup>
        {selected !== undefined ? (
          <div>
            <Button type="button" variant="ghost" size="sm" onClick={() => onChange(undefined)}>
              {t("clear")}
            </Button>
          </div>
        ) : null}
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
    return (
      <Field orientation="horizontal">
        <Switch id={def.id} checked={value} disabled={Boolean(blocked)} onCheckedChange={(c) => onChange(c)} />
        <FieldLabel htmlFor={def.id}>
          {label} {source ? <Badge variant="outline">{source}</Badge> : null}
        </FieldLabel>
        {blocked ? <FieldDescription>{why(blocked.because)}</FieldDescription> : null}
      </Field>
    );
  }

  if (def.type === "string")
    return (
      <Field>
        <FieldLabel htmlFor={def.id}>{label}</FieldLabel>
        <Input id={def.id} value={(selected as string) ?? ""} onChange={(e) => onChange(e.target.value)} />
      </Field>
    );

  const r = state.range;
  const limit = r?.maxBecause ?? r?.minBecause;
  return (
    <Field>
      <FieldLabel htmlFor={def.id}>
        {label}
        {def.type === "quantity" ? ` (${def.unit})` : ""} {source ? <Badge variant="outline">{source}</Badge> : null}
      </FieldLabel>
      <Input
        id={def.id}
        type="number"
        inputMode="decimal"
        min={r?.min}
        max={r?.max}
        placeholder={state.value !== undefined ? String(state.value) : undefined}
        value={selected === undefined ? "" : String(selected)}
        onChange={(e) => onChange(e.target.value === "" ? undefined : Number(e.target.value))}
      />
      {r ? (
        <FieldDescription>
          {t("rangeHint", { min: r.min, max: r.max })}
          {limit ? ` · ${t("limitedBy", { message: why(limit) })}` : ""}
        </FieldDescription>
      ) : null}
    </Field>
  );
}
