"use client";

import type { DraftSimulation } from "@cpq-platform/services";
import { Alert, AlertDescription, AlertTitle } from "@cpq-platform/ui/components/alert";
import { Button } from "@cpq-platform/ui/components/button";
import { buttonClass } from "@cpq-platform/ui/components/button-variants";
import { Card } from "@cpq-platform/ui/components/card";
import { CodeBlock, CodeBlockContent, CodeBlockLine } from "@cpq-platform/ui/components/code-block";
import { DescriptionItem, DescriptionList } from "@cpq-platform/ui/components/description-list";
import { Field, FieldGroup, FieldLabel } from "@cpq-platform/ui/components/field";
import { Icon } from "@cpq-platform/ui/components/icon";
import { Input } from "@cpq-platform/ui/components/input";
import { NativeSelect, NativeSelectOption } from "@cpq-platform/ui/components/native-select";
import { Stat, StatDescription, StatLabel, StatValue } from "@cpq-platform/ui/components/stat";
import { TestTube01Icon } from "@hugeicons/core-free-icons";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { Link, useRouter } from "@/i18n/navigation";
import { saveTestCaseAction } from "../../../actions";
import { MapOrList } from "../../_components/graph-views";
import { type DraftMark, ModelFrame } from "../../_components/model-frame";

export type SimulatedAttribute =
  | { id: string; label: string; kind: "choice"; options: { id: string; label: string }[] }
  | { id: string; label: string; kind: "boolean" }
  | { id: string; label: string; kind: "text" }
  | { id: string; label: string; kind: "number"; unit: string | null };

type Value = string | number | boolean;

/** Board E4: the draft's attributes on the left, what the engine decided on the right, one line per rule. */
export function SimulateView({
  productId,
  code,
  draft,
  attributes,
  names,
  run,
  configureHref,
}: {
  productId: string;
  code: string;
  draft: DraftMark;
  attributes: SimulatedAttribute[];
  /** What the rules, constraints and formulas are called, by id. */
  names: Record<string, string>;
  run: DraftSimulation;
  configureHref: string | null;
}) {
  const t = useTranslations("Simulate");
  const tg = useTranslations("SimulateMap");
  const format = useFormatter();
  const locale = useLocale();
  const router = useRouter();
  const [pending, start] = useTransition();
  const [failed, setFailed] = useState(false);
  const studio = `/app/products/${productId}`;
  const { simulation: sim, selections } = run;
  const onGraph = `${studio}/simulate?view=graph${
    Object.keys(selections).length ? `&s=${encodeURIComponent(JSON.stringify(selections))}` : ""
  }`;
  const valid = sim.status === "valid" || sim.status === "validWithWarnings";
  const violated = sim.steps.filter((s) => s.state === "violated");

  const choose = (id: string, value: Value | undefined) => {
    const next: Record<string, Value> = { ...(selections as Record<string, Value>) };
    if (value === undefined) delete next[id];
    else next[id] = value;
    const query = Object.keys(next).length ? `?s=${encodeURIComponent(JSON.stringify(next))}` : "";
    start(() => router.replace(`${studio}/simulate${query}`, { scroll: false }));
  };

  const saveAsTest = () =>
    start(async () => {
      const r = await saveTestCaseAction(productId, {
        name: t("testName", { count: Object.keys(selections).length }),
        selections,
        expectation: { status: sim.status },
      });
      if (!r.ok) return setFailed(true);
      router.push(`${studio}?tab=tests`);
    });

  const money = (minor: string, currency: string) =>
    format.number(Number(minor) / 100, { style: "currency", currency, minimumFractionDigits: 2 });
  const mark = (state: "holds" | "violated" | "open") => (state === "holds" ? "✓" : state === "violated" ? "✗" : "·");
  const message = (s: (typeof sim.steps)[number]) => s.messages?.[locale] ?? s.message;
  const shown = (a: SimulatedAttribute, v: Value) =>
    a.kind === "number" && typeof v === "number"
      ? `${format.number(v, { useGrouping: "always" })}${a.unit ? ` ${a.unit}` : ""}`
      : a.kind === "boolean"
        ? t(v ? "yes" : "no")
        : a.kind === "choice"
          ? (a.options.find((o) => o.id === v)?.label ?? String(v))
          : String(v);
  const named = (id: string) => names[id] ?? id;
  const digits = (v: number) => format.number(v, { useGrouping: "always" });
  const formula = (v: number | { min: number; max: number }) =>
    typeof v === "number" ? digits(v) : `${digits(v.min)}–${digits(v.max)}`;

  return (
    <ModelFrame
      productId={productId}
      code={code}
      view="simulate"
      title={t("crumb")}
      draft={draft}
      tools={<MapOrList view="list" list={tg("steps")} onChange={() => router.push(onGraph)} />}
      actions={
        <>
          {configureHref ? (
            <Link href={configureHref} className={buttonClass({ variant: "ghost" })}>
              <Icon name="sliders-horizontal" />
              {t("openConfigurator")}
            </Link>
          ) : null}
          <Button variant="outline" disabled={pending} onClick={saveAsTest}>
            <Icon name={TestTube01Icon} />
            {t("saveAsTest")}
          </Button>
        </>
      }
      foot={
        <>
          <span
            className={
              sim.status === "valid" ? "text-success" : sim.status === "invalid" ? "text-destructive" : "text-warning"
            }
          >
            ● {t(`status.${sim.status}`)}
          </span>
          <span>{t("ms", { ms: run.ms })}</span>
        </>
      }
    >
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4 max-md:gap-3.5">
        {failed ? (
          <Alert variant="destructive">
            <AlertDescription>{t("saveFailed")}</AlertDescription>
          </Alert>
        ) : null}
        <div className="grid grid-cols-[420px_minmax(0,1fr)] items-start gap-6 max-md:grid-cols-1 max-md:gap-3.5">
          {/* On a phone the board shows the choices made, read only: the form is the computer's. */}
          <DescriptionList className="md:hidden">
            {attributes.flatMap((a) => {
              const v = (selections as Record<string, Value>)[a.id];
              return v === undefined
                ? []
                : [
                    <DescriptionItem key={a.id} term={a.label}>
                      {shown(a, v)}
                    </DescriptionItem>,
                  ];
            })}
          </DescriptionList>
          <Card padding="figure" className="max-md:hidden">
            <FieldGroup gap={8}>
              {attributes.map((a) => {
                const chosen = (selections as Record<string, Value>)[a.id];
                const fieldId = `sim-${a.id}`;
                return (
                  <Field key={a.id} orientation="horizontal" variant="pair">
                    <FieldLabel htmlFor={fieldId}>{a.label}</FieldLabel>
                    {a.kind === "number" ? (
                      <Input
                        id={fieldId}
                        type="number"
                        size="sm"
                        mono
                        inputMode="decimal"
                        defaultValue={typeof chosen === "number" ? String(chosen) : ""}
                        placeholder={a.unit ?? ""}
                        onBlur={(e) => {
                          const v = e.currentTarget.value.trim();
                          const n = v === "" ? undefined : Number(v);
                          if (n !== chosen && (n === undefined || Number.isFinite(n))) choose(a.id, n);
                        }}
                      />
                    ) : a.kind === "text" ? (
                      <Input
                        id={fieldId}
                        size="sm"
                        defaultValue={typeof chosen === "string" ? chosen : ""}
                        onBlur={(e) => {
                          const v = e.currentTarget.value.trim() || undefined;
                          if (v !== chosen) choose(a.id, v);
                        }}
                      />
                    ) : (
                      <NativeSelect
                        id={fieldId}
                        mono
                        width="full"
                        size="sm"
                        value={chosen === undefined ? "" : String(chosen)}
                        onChange={(e) => {
                          const v = e.currentTarget.value;
                          choose(a.id, v === "" ? undefined : a.kind === "boolean" ? v === "true" : v);
                        }}
                      >
                        <NativeSelectOption value="">{t("engineDecides")}</NativeSelectOption>
                        {a.kind === "boolean" ? (
                          <>
                            <NativeSelectOption value="true">{t("yes")}</NativeSelectOption>
                            <NativeSelectOption value="false">{t("no")}</NativeSelectOption>
                          </>
                        ) : (
                          a.options.map((o) => (
                            <NativeSelectOption key={o.id} value={o.id}>
                              {o.label}
                            </NativeSelectOption>
                          ))
                        )}
                      </NativeSelect>
                    )}
                  </Field>
                );
              })}
            </FieldGroup>
          </Card>
          <div className="flex min-w-0 flex-col gap-6 max-md:gap-3.5">
            <div className="grid grid-cols-3 gap-4 max-md:hidden">
              <Card padding="figure">
                <Stat size="card">
                  <StatLabel>{t("outcome")}</StatLabel>
                  <StatValue>{t(`status.${sim.status}`)}</StatValue>
                  <StatDescription>
                    {sim.violations > 0 ? t("violations", { count: sim.violations }) : t(`statusNote.${sim.status}`)}
                  </StatDescription>
                </Stat>
              </Card>
              <Card padding="figure">
                <Stat size="card">
                  <StatLabel>{t("price")}</StatLabel>
                  <StatValue>{sim.gross && sim.currency ? money(sim.gross, sim.currency) : "—"}</StatValue>
                  <StatDescription>{sim.gross ? t("priceNote") : t("noPrice")}</StatDescription>
                </Stat>
              </Card>
              <Card padding="figure">
                <Stat size="card">
                  <StatLabel>{t("engine")}</StatLabel>
                  <StatValue>{t("ms", { ms: run.ms })}</StatValue>
                  <StatDescription>{t("draft", { draft: run.draft })}</StatDescription>
                </Stat>
              </Card>
            </div>
            {valid ? null : (
              <Alert
                variant={sim.status === "invalid" ? "destructive" : "default"}
                appearance="soft-tone"
                className="md:hidden"
              >
                <Icon name="circle-alert" />
                <AlertTitle>{t(`statusTitle.${sim.status}`)}</AlertTitle>
                {violated.length ? (
                  <AlertDescription>
                    {violated.map((v) => `${named(v.id)}: ${message(v)}`).join(" · ")}
                  </AlertDescription>
                ) : null}
              </Alert>
            )}
            <CodeBlock variant="muted" tone="text">
              <CodeBlockContent wrap>
                {sim.steps.map((s) => (
                  <CodeBlockLine key={s.id} variant={s.state === "violated" ? "error" : "default"}>
                    {`${mark(s.state)} ${named(s.id)} · ${message(s)}${s.state === "violated" ? ` · ${t("violated")}` : ""}`}
                  </CodeBlockLine>
                ))}
                {sim.formulas.map((f) => (
                  <CodeBlockLine key={f.id}>{`· ${named(f.id)} = ${formula(f.value)}`}</CodeBlockLine>
                ))}
              </CodeBlockContent>
            </CodeBlock>
          </div>
        </div>
        <div className="sticky bottom-0 -mx-4 mt-auto -mb-4 flex gap-2 border-t border-border bg-background px-4 pt-3 pb-7 md:hidden">
          <Button size="bar" disabled={pending} onClick={saveAsTest}>
            {t("saveAsTest")}
          </Button>
        </div>
      </div>
    </ModelFrame>
  );
}
