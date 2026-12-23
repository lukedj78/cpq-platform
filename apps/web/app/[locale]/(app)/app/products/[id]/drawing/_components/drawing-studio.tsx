"use client";

import {
  compile,
  type DraftDocument,
  type Drawing,
  type DrawingSpec,
  drawingOf,
  type Selections,
  writeDrawing,
} from "@cpq-platform/engine";
import { Alert, AlertDescription } from "@cpq-platform/ui/components/alert";
import { Badge } from "@cpq-platform/ui/components/badge";
import { Button } from "@cpq-platform/ui/components/button";
import { Card } from "@cpq-platform/ui/components/card";
import { DrawingSheet } from "@cpq-platform/ui/components/drawing-sheet";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle } from "@cpq-platform/ui/components/empty";
import { Field, FieldDescription, FieldLabel } from "@cpq-platform/ui/components/field";
import { Icon } from "@cpq-platform/ui/components/icon";
import { NativeSelect, NativeSelectOption } from "@cpq-platform/ui/components/native-select";
import { PageHeader } from "@cpq-platform/ui/components/page-header";
import {
  SegmentedControl,
  SegmentedControlIndicator,
  SegmentedControlItem,
} from "@cpq-platform/ui/components/segmented-control";
import { Tabs, TabsList, TabsTrigger } from "@cpq-platform/ui/components/tabs";
import { Textarea } from "@cpq-platform/ui/components/textarea";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { useId, useMemo, useRef, useState, useTransition } from "react";
import { FramePage } from "@/components/app/app-frame";
import { useRouter } from "@/i18n/navigation";
import {
  attributesOf,
  checkDrawing,
  SNIPPETS,
  sampleOf,
  snippetsOf,
  startingView,
  statesOf,
  type ViewKind,
  withLine,
  withView,
} from "@/lib/model/drawing";
import { applyCommandAction } from "../../../actions";
import { Insert, Wrong } from "../../_components/expression-field";
import { useRefusal } from "../../_components/use-refusal";
import { useModelWords } from "../../editor/_components/use-model-words";
import { ValuesForm } from "../../simulate/_components/values-form";
import { STUDIO_TABS, studioTabHref } from "../../versions/_components/version-history";

type Model = DraftDocument["model"];
const VIEWS: ViewKind[] = ["plan", "elevation"];
/** The preview's values when they are nobody's test case. */
const OWN = "own";

/**
 * Board D20 (F3.8.4): the drawing's schema as text, and what the engine draws from it while it is written. The line
 * the caret is on stands out in the drawing, and pressing a shape goes to its line.
 */
export function DrawingStudio({
  productId,
  code,
  model,
  tests,
  canEdit,
}: {
  productId: string;
  code: string;
  model: Model;
  tests: { id: string; name: string; selections: Selections }[];
  canEdit: boolean;
}) {
  const t = useTranslations("Drawing");
  const ts = useTranslations("Studio");
  const format = useFormatter();
  const locale = useLocale();
  const router = useRouter();
  const refusal = useRefusal();
  const words = useModelWords(model);
  const id = useId();
  const box = useRef<HTMLTextAreaElement>(null);
  const studio = `/app/products/${productId}`;

  const [saved, setSaved] = useState(() => (model.drawing ? writeDrawing(model.drawing) : ""));
  const [text, setText] = useState(saved);
  const [caret, setCaret] = useState<number | null>(null);
  const [kind, setKind] = useState<ViewKind>(model.drawing?.views[0]?.kind ?? "plan");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  // The model without its drawing: whatever is being written, the rest of it stands.
  const cm = useMemo(() => compile({ ...model, drawing: undefined }), [model]);
  const check = useMemo(() => checkDrawing(model, cm, text), [model, cm, text]);
  const empty = !text.trim();
  // While a line is half written the drawing stays the last one that made sense.
  const [good, setGood] = useState<DrawingSpec | null>(check.drawing ?? null);
  if (check.drawing && check.drawing !== good) setGood(check.drawing);
  const spec = empty ? null : (check.drawing ?? good);

  const [values, setValues] = useState<{ from: string; selections: Selections } | null>(null);
  const uses = useMemo(() => (spec ? attributesOf(model, spec) : new Set<string>()), [model, spec]);
  const sample = useMemo(() => sampleOf(model, cm, uses), [model, cm, uses]);
  const selections = values?.selections ?? sample;
  const states = useMemo(() => statesOf(cm, selections), [cm, selections]);
  const { drawing, ms } = useMemo((): { drawing: Drawing | null; ms: number } => {
    const from = performance.now();
    const drawn = spec ? drawingOf(compile({ ...model, drawing: spec }), selections) : null;
    return { drawing: drawn, ms: Math.max(1, Math.round(performance.now() - from)) };
  }, [model, spec, selections]);

  const at = spec?.views.findIndex((v) => v.kind === kind) ?? -1;
  const view = drawing?.views[at];
  const lines = check.items?.[at] ?? [];
  const on = caret === null ? -1 : lines.findIndex(([from, to]) => caret >= from && caret <= to);
  const touched = text !== saved;
  const dirty = touched && text.trim() !== saved.trim();

  const write = (next: string) => {
    setText(next);
    setError(null);
  };
  const select = (from: number, to: number) =>
    requestAnimationFrame(() => {
      box.current?.focus();
      box.current?.setSelectionRange(from, to);
      setCaret(from);
    });
  const place = (what: string, from: number, to: number) => {
    write(text.slice(0, from) + what + text.slice(to));
    select(from + what.length, from + what.length);
  };
  const addView = (which: ViewKind) => {
    write(withView(text, startingView(model, which)));
    setKind(which);
  };
  const shapes = snippetsOf(spec?.views[at] ?? startingView(model, kind), t("word"));
  const insert = (what: string) => {
    if (Object.values(shapes).includes(what)) {
      const has = at >= 0 || !empty;
      const line = withLine(has ? text : withView(text, startingView(model, kind)), kind, what, caret);
      write(line.text);
      return select(line.from, line.to);
    }
    const from = caret === null ? text.length : (box.current?.selectionStart ?? text.length);
    const before = text.slice(0, from);
    place(`${before && !/[\s(]$/.test(before) ? " " : ""}${what}`, from, box.current?.selectionEnd ?? from);
  };
  const save = () =>
    start(async () => {
      if (!empty && !check.drawing) return;
      const next = check.drawing ?? null;
      const r = await applyCommandAction(productId, { type: "drawing.set", drawing: next });
      if (!r.ok) return setError(refusal(r));
      const written = next ? writeDrawing(next) : "";
      setSaved(written);
      setText(written);
      setError(null);
      router.refresh();
    });

  const number = (n: number) => format.number(n, { maximumFractionDigits: 1, useGrouping: "always" });
  const size = (n: number) => `${number(n)} mm`;
  const missing = [...new Set(view?.unresolved.flatMap((u) => u.needs) ?? [])].map((x) => words.name(x));
  const problem = empty ? null : (check.problem ?? null);
  // A long line takes more than one: 52 letters fit in the column.
  const written = text.split("\n").reduce((n, line) => n + Math.max(Math.ceil(line.length / 52), 1), 0);
  const rows = Math.min(Math.max(written + 1, 8), 26);
  // A schema that never made sense: there is nothing to show yet, not a view to add.
  const broken = problem !== null && !spec;
  const saveButton = (bar?: "bar") => (
    <Button size={bar} disabled={!canEdit || pending || !dirty || !!problem} onClick={save}>
      {t("save")}
    </Button>
  );

  // On a phone the switch and the verdict stand outside the sheet, which keeps the width.
  const views = () => (
    <SegmentedControl<ViewKind>
      aria-label={t("view")}
      value={kind}
      onValueChange={(v) => (v === null ? null : setKind(v))}
    >
      <SegmentedControlIndicator />
      {VIEWS.map((v) => (
        <SegmentedControlItem key={v} value={v}>
          {t(v)}
        </SegmentedControlItem>
      ))}
    </SegmentedControl>
  );
  const verdict = view?.size ? (
    <Badge variant={problem ? "warning" : "success"}>
      <Icon name={problem ? "triangle-alert" : "check"} />
      <span suppressHydrationWarning>{problem ? t("lastGood") : t("drawn", { ms })}</span>
    </Badge>
  ) : null;

  return (
    <>
      <FramePage crumb={[{ label: code, href: studio }, t("crumb")]} title={t("title", { code })} back={studio} />
      <main className="flex flex-1 flex-col gap-6 px-10 py-8 max-md:gap-3.5 max-md:p-4">
        <PageHeader
          className="max-md:hidden"
          eyebrow={code}
          title={model.label}
          actions={
            <>
              {dirty ? <span className="self-center text-caption text-warning">{t("unsaved")}</span> : null}
              {saveButton()}
            </>
          }
        />
        <Tabs
          value="drawing"
          onValueChange={(tab) => router.push(studioTabHref(productId, String(tab)))}
          className="max-md:hidden"
        >
          <TabsList variant="page">
            {STUDIO_TABS.map((tab) => (
              <TabsTrigger key={tab} value={tab}>
                {ts(`tabs.${tab}`)}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
        {error ? (
          <Alert variant="destructive" live>
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        ) : null}
        <div className="grid grid-cols-[420px_minmax(0,1fr)] items-start gap-6 max-lg:grid-cols-1 max-md:gap-3.5">
          <div className="flex min-w-0 flex-col gap-4 max-lg:order-last">
            <Field data-invalid={problem ? true : undefined}>
              <span className="flex min-h-7 items-center justify-between gap-2">
                <FieldLabel htmlFor={`${id}-schema`}>{t("schema")}</FieldLabel>
                {canEdit ? (
                  <Insert
                    model={model}
                    words={words}
                    first={{
                      heading: t("shapes"),
                      items: SNIPPETS.map((s) => ({ id: s, title: t(`shape.${s}`), text: shapes[s] })),
                    }}
                    onPick={insert}
                  />
                ) : null}
              </span>
              <Textarea
                ref={box}
                id={`${id}-schema`}
                variant="ink"
                rows={rows}
                spellCheck={false}
                autoCapitalize="off"
                autoCorrect="off"
                readOnly={!canEdit}
                aria-invalid={problem ? true : undefined}
                placeholder={writeDrawing({ views: [startingView(model, kind)] })}
                value={text}
                onChange={(e) => write(e.target.value)}
                onSelect={(e) => setCaret(e.currentTarget.selectionStart)}
              />
              {problem ? (
                <Wrong
                  problem={problem}
                  words={words}
                  onShow={() => select(problem.from, Math.max(problem.to, problem.from))}
                  onReplace={(by) => {
                    const from = text.indexOf(problem.found, problem.from);
                    if (from >= 0) place(by, from, from + problem.found.length);
                  }}
                />
              ) : (
                <FieldDescription size="hint">{t("help")}</FieldDescription>
              )}
            </Field>
            {spec && uses.size ? (
              <>
                {tests.length ? (
                  <Field>
                    <FieldLabel htmlFor={`${id}-values`}>{t("values")}</FieldLabel>
                    <NativeSelect
                      id={`${id}-values`}
                      className="w-full"
                      value={values?.from ?? ""}
                      onChange={(e) => {
                        const tc = tests.find((x) => x.id === e.target.value);
                        if (e.target.value === OWN) return setValues({ from: OWN, selections });
                        setValues(tc ? { from: tc.id, selections: tc.selections } : null);
                      }}
                    >
                      <NativeSelectOption value="">{t("sample")}</NativeSelectOption>
                      {tests.map((tc) => (
                        <NativeSelectOption key={tc.id} value={tc.id}>
                          {tc.name}
                        </NativeSelectOption>
                      ))}
                      <NativeSelectOption value={OWN}>{t("own")}</NativeSelectOption>
                    </NativeSelect>
                  </Field>
                ) : (
                  <p className="text-sm font-medium">{t("values")}</p>
                )}
                {/* A test case is taken as it is: to try others, «own». */}
                {values && values.from !== OWN ? null : (
                  <ValuesForm
                    attributes={model.attributes.filter((a) => uses.has(a.id))}
                    states={states}
                    selections={selections}
                    words={words}
                    onChange={(a, value) => {
                      const { [a]: _was, ...rest } = selections;
                      setValues({ from: OWN, selections: value === undefined ? rest : { ...rest, [a]: value } });
                    }}
                  />
                )}
              </>
            ) : null}
          </div>
          <div className="flex min-w-0 flex-col gap-3.5 lg:sticky lg:top-6">
            <div className="md:hidden">{views()}</div>
            <Card padding="drawing" gap="sm">
              <div className="flex items-center justify-between gap-2 max-md:hidden">
                {views()}
                {verdict}
              </div>
              {view?.size ? (
                <DrawingSheet
                  className="h-100 max-md:h-60"
                  label={t("label", { view: t(kind), product: model.label })}
                  size={view.size}
                  shapes={view.shapes}
                  dimensions={view.dimensions}
                  measure={size}
                  active={on >= 0 ? on : null}
                  onPick={(item) => {
                    const line = lines[item];
                    if (line) select(...line);
                  }}
                  caption={[
                    t(kind).toLocaleUpperCase(locale),
                    view.scale ? t("scale", { scale: view.scale }) : null,
                    code,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                  note={view.notes.map((n) => `${n.label} ${n.count} × ${size(n.every)}`).join(" · ") || undefined}
                />
              ) : (
                <Empty size="sm" className="min-h-100 max-md:min-h-60">
                  <EmptyHeader>
                    <EmptyTitle>
                      {broken
                        ? t("broken")
                        : at < 0
                          ? t(empty ? "none" : "noView", { view: t(kind).toLowerCase() })
                          : t(drawing ? "noSize" : "clash")}
                    </EmptyTitle>
                    <EmptyDescription>
                      {broken
                        ? t("brokenText")
                        : at < 0
                          ? t("noneText")
                          : drawing
                            ? missing.length
                              ? t("needs", { names: missing.join(", ") })
                              : t("noMeasure")
                            : t("clashText")}
                    </EmptyDescription>
                  </EmptyHeader>
                  {at < 0 && canEdit && !problem ? (
                    <EmptyContent>
                      <Button variant="outline" onClick={() => addView(kind)}>
                        <Icon name="plus" />
                        {t(`start.${kind}`)}
                      </Button>
                    </EmptyContent>
                  ) : null}
                </Empty>
              )}
              {view?.size && (view.unresolved.length || view.clipped) ? (
                <p className="text-caption text-warning">
                  {view.unresolved.length
                    ? t("left", { count: view.unresolved.length, names: missing.join(", ") || t("noMeasure") })
                    : t("clipped")}
                </p>
              ) : null}
            </Card>
            <div className="md:hidden">{verdict}</div>
          </div>
        </div>
        {dirty ? (
          <div className="sticky bottom-0 -mx-4 mt-auto -mb-4 flex gap-2 border-t border-border bg-background px-4 pt-3 pb-7 md:hidden">
            {saveButton("bar")}
          </div>
        ) : null}
      </main>
    </>
  );
}
