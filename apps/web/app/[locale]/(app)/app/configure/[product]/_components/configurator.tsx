"use client";

import {
  type AttributeState,
  availableValues,
  buildScene,
  compile,
  type DraftDocument,
  describeVisual,
  type Explanation,
  evaluate,
  explanationText,
  type PartLibrary,
  price,
  type Selections,
  type SelectionValue,
} from "@cpq-platform/engine";
import { Badge } from "@cpq-platform/ui/components/badge";
import { Button } from "@cpq-platform/ui/components/button";
import { Card } from "@cpq-platform/ui/components/card";
import { Checkbox } from "@cpq-platform/ui/components/checkbox";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@cpq-platform/ui/components/field";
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
import { PageHeader } from "@cpq-platform/ui/components/page-header";
import { Plan, type PlanPost } from "@cpq-platform/ui/components/plan";
import { Popover, PopoverContent, PopoverTrigger } from "@cpq-platform/ui/components/popover";
import { RadioGroup, RadioGroupItem } from "@cpq-platform/ui/components/radio-group";
import { ResponsiveDialog } from "@cpq-platform/ui/components/responsive-dialog";
import { SegmentedControl, SegmentedControlItem } from "@cpq-platform/ui/components/segmented-control";
import {
  Stepper,
  StepperDescription,
  StepperIndicator,
  StepperItem,
  StepperList,
  StepperProgress,
  StepperStep,
  StepperTitle,
} from "@cpq-platform/ui/components/stepper";
import { Switch } from "@cpq-platform/ui/components/switch";
import { useLocale, useTranslations } from "next-intl";
import { useMemo, useState, useSyncExternalStore, useTransition } from "react";
import { FramePage } from "@/components/app/app-frame";
import { SceneView } from "@/components/configure/scene-view";
import { useRouter } from "@/i18n/navigation";
import { formatMinor } from "@/lib/model/money";
import { saveConfigurationAction } from "../../../configurations/actions";
import { createQuoteAction } from "../../../quotes/actions";

type Attr = DraftDocument["model"]["attributes"][number];
type Step = { id: string; label: string; attrs: string[] };

/**
 * Wireframes G2 and G3. The engine runs here, in the browser, on the published version: every
 * choice shows at once what is still allowed and why the rest is not. The quote is computed again
 * on the server from the saved version (the engine decides there too).
 *
 * Board G2 lays it out as a guided flow: the steps down the side (one per module of the model, the
 * choices outside any module first), one step at a time in the middle with the measures always in
 * view, and the price as the engine computes it on the other side.
 */
export interface SavedConfiguration {
  id: string;
  code: string;
  name: string;
  selections: Selections;
  /** A newer version of the product exists; this configuration stays on its own. */
  outdated: boolean;
}

const noop = () => () => {};

/** True once the page runs in the browser: what only the browser measures waits for it. */
function useHydrated() {
  return useSyncExternalStore(
    noop,
    () => true,
    () => false,
  );
}

/** A rule's or a constraint's id as people read it: r_07 → R-07. */
const ruleCode = (id: string) => id.toUpperCase().replaceAll("_", "-");

export function Configurator({
  productName,
  productCode,
  versionId,
  versionSha,
  versionNumber,
  document,
  library = null,
  today,
  saved,
}: {
  productName: string;
  /** PB-300: the product's short name, the phone's title and the drawing's caption (board G2). */
  productCode: string;
  versionId: string;
  /** The published document's hash: the same configuration on it gives the same result. */
  versionSha: string;
  versionNumber: number;
  document: DraftDocument;
  /** The pack's part library (ADR 0018): with one, the drawing is in 3D too (board G26). */
  library?: PartLibrary | null;
  today: string;
  saved?: SavedConfiguration;
}) {
  const t = useTranslations("Configure");
  const st = useTranslations("Studio");
  const locale = useLocale();
  const hydrated = useHydrated();
  const cm = useMemo(() => compile(document.model), [document]);
  const [selections, setSelections] = useState<Selections>(saved?.selections ?? {});
  const [saving, setSaving] = useState<false | "save" | "quote">(false);
  const router = useRouter();
  const [quoting, startQuote] = useTransition();
  const [quoteError, setQuoteError] = useState<string | null>(null);
  // A quote is made from what is saved: unsaved changes are saved first.
  const dirty = saved ? JSON.stringify(saved.selections) !== JSON.stringify(selections) : true;
  const run = useMemo(() => {
    const start = performance.now();
    const domain = availableValues(cm, selections);
    const evaluation = evaluate(cm, selections);
    const quote = price(cm, document.priceLists, selections, { date: today });
    return { domain, evaluation, quote, ms: Math.max(1, Math.round(performance.now() - start)) };
  }, [cm, document, selections, today]);
  const { domain, evaluation, quote } = run;
  // A number's range comes from the other choices: with its own value in, it would shrink to that value.
  // So are an enum's options: with its own choice in, every other option would read "another one is chosen".
  const ranges = useMemo(() => {
    const out = new Map<string, Pick<AttributeState, "range" | "options">>();
    for (const a of document.model.attributes) {
      const numeric = a.type === "integer" || a.type === "decimal" || a.type === "quantity";
      if ((!numeric && a.type !== "enum") || selections[a.id] === undefined) continue;
      const { [a.id]: _own, ...others } = selections;
      const free = availableValues(cm, others).attributes.find((x) => x.id === a.id);
      out.set(a.id, numeric ? { range: free?.range } : { options: free?.options });
    }
    return out;
  }, [cm, document, selections]);
  const defs = new Map(document.model.attributes.map((a) => [a.id, a]));
  const states = new Map(domain.attributes.map((a) => [a.id, a]));
  const shownAttr = (id: string) => {
    const a = states.get(id);
    return a !== undefined && a.active !== false && !a.hidden;
  };
  const stateOf = (id: string): AttributeState | undefined => {
    const a = states.get(id);
    const free = ranges.get(id);
    return a && free ? { ...a, ...free } : a;
  };
  const number = (n: number) => new Intl.NumberFormat(locale, { useGrouping: "always" }).format(n);
  const money = (minor: string | number | bigint) =>
    quote.ok ? formatMinor(String(minor), quote.currency, locale) : String(minor);

  // The steps: the choices outside any module, then one per module, each only while something in it is shown.
  const steps = useMemo(() => {
    const model = document.model;
    const modules = new Set(model.modules.map((m) => m.id));
    const loose = model.attributes.filter((a) => !a.module || !modules.has(a.module)).map((a) => a.id);
    const out: Step[] = loose.length ? [{ id: "_main", label: t("general"), attrs: loose }] : [];
    for (const m of model.modules)
      out.push({
        id: m.id,
        label: m.label ?? m.id,
        attrs: model.attributes.filter((a) => a.module === m.id).map((a) => a.id),
      });
    return out;
  }, [document, t]);
  const shown = steps.filter((s) => s.attrs.some(shownAttr));
  const [stepId, setStepId] = useState<string | undefined>(undefined);
  const index = Math.max(
    0,
    shown.findIndex((s) => s.id === stepId),
  );
  const current = shown[index];
  // Measures (quantities) stay in view on every step: in made-to-measure, every choice depends on them.
  const measures = document.model.attributes.filter((a) => a.type === "quantity" && shownAttr(a.id)).map((a) => a.id);
  const own = current ? current.attrs.filter((id) => shownAttr(id) && !measures.includes(id)) : [];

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
          : explanationText(b, locale);

  // A value the choices made leave no way around; a proposal, or what follows from one, is not a choice.
  const decided = (id: string) => {
    const s = states.get(id);
    return s?.source === "forced" ? s.value : undefined;
  };
  // What a step holds, in a few words: its measures side by side, its choices by name; "to choose" while empty.
  const summary = (step: Step) => {
    const sizes: string[] = [];
    let unit = "";
    const words: string[] = [];
    for (const id of step.attrs) {
      const def = defs.get(id);
      // What was chosen, or what the choices made force (board G26): a value only proposed is still "to choose".
      const v = selections[id] ?? decided(id);
      if (!def || v === undefined || !shownAttr(id)) continue;
      if (def.type === "quantity" && typeof v === "number") {
        sizes.push(number(v));
        unit = def.unit;
      } else if (def.type === "enum")
        words.push((def.options.find((o) => o.id === v)?.label ?? String(v)).toLocaleLowerCase(locale));
      else if (def.type === "multiEnum" && Array.isArray(v))
        words.push(...v.map((x) => (def.options.find((o) => o.id === x)?.label ?? x).toLocaleLowerCase(locale)));
      else if ((def.type === "integer" || def.type === "decimal") && typeof v === "number") words.push(number(v));
    }
    const text = [sizes.length ? `${sizes.join(" × ")} ${unit}`.trim() : "", ...words].filter(Boolean).join(", ");
    return text || t("toChoose");
  };
  // A step is done when everything it asks for is chosen, or forced by what was chosen.
  const done = (step: Step) => {
    const asked = step.attrs.filter((id) => shownAttr(id) && defs.get(id)?.type !== "boolean");
    return asked.length > 0 && asked.every((id) => selections[id] !== undefined || decided(id) !== undefined);
  };
  const completed = shown.filter((s) => s !== current && done(s)).map((s) => s.id);
  const order = shown.map((s) => s.id);

  // What choosing another option would change in the price; nothing when it can't be priced.
  const delta = (id: string, option: string) => {
    if (!quote.ok) return null;
    const other = price(cm, document.priceLists, { ...selections, [id]: option }, { date: today });
    if (!other.ok) return null;
    const d = BigInt(other.net) - BigInt(quote.net);
    return d === 0n ? t("included") : money(d);
  };

  const valid = evaluation.status.startsWith("valid");
  const canQuote = quote.ok && valid && !quoting;
  const quoteSaved = (id: string) => {
    setQuoteError(null);
    startQuote(async () => {
      const r = await createQuoteAction(id);
      if (r.ok) router.push(`/app/quotes/${r.id}`);
      else setQuoteError(t("quoteError"));
    });
  };
  const addToQuote = () => {
    if (saved && !dirty) quoteSaved(saved.id);
    else setSaving("quote");
  };
  const hash = versionSha.slice(0, 7);
  const stampShort = hydrated
    ? t("engineShortTimed", { number: versionNumber, ms: run.ms })
    : t("engineShort", { number: versionNumber });
  const stamp = hydrated
    ? t("engineTimed", { number: versionNumber, hash, ms: run.ms })
    : t("engine", { number: versionNumber, hash });

  // The drawing, when the model has one: the frame, its posts and its members, as the engine places them.
  const visual = useMemo(() => describeVisual(cm, selections), [cm, selections]);
  // Board G26: the same description, drawn in 3D with the pack's part library. Deterministic like the
  // rest: same choices, same version, same scene.
  const scene = useMemo(
    () => (library && !("error" in visual) ? buildScene(visual, library) : null),
    [visual, library],
  );
  const [drawingView, setDrawingView] = useState<"3d" | "plan">("3d");
  const drawing = useMemo(() => {
    const v = visual;
    if ("error" in v) return null;
    const frame = v.parts.find((p) => p.part === "frame");
    const width = frame?.params.width;
    const depth = frame?.params.depth;
    if (typeof width !== "number" || typeof depth !== "number") return null;
    const posts: PlanPost[] = v.parts
      .filter((p) => p.part === "post" && typeof p.params.x === "number" && typeof p.params.y === "number")
      .map((p) => ({
        x: p.params.x as number,
        y: p.params.y as number,
        accent: p.params.accent === true,
        label: typeof p.params.label === "string" ? p.params.label : undefined,
      }));
    const member = v.parts.find((p) => p.part === "member");
    const size = member?.params.size;
    return {
      width,
      depth,
      posts,
      members: member?.count ?? 0,
      note:
        member && typeof member.params.label === "string"
          ? `${member.params.label} ${member.count ?? 1}${typeof size === "number" ? ` × ${size} ${v.units}` : ""}`
          : undefined,
    };
  }, [visual]);

  const plan = drawing ? (
    <Plan
      label={t("drawingLabel", { product: productName })}
      width={drawing.width}
      depth={drawing.depth}
      posts={drawing.posts}
      members={drawing.members}
      widthLabel={`${number(drawing.width)} mm`}
      depthLabel={`${number(drawing.depth)} mm`}
      caption={[t("plan").toLocaleUpperCase(locale), productCode, saved?.code].filter(Boolean).join(" · ")}
      note={drawing.note}
    />
  ) : null;

  const showing3d = scene !== null && (drawingView === "3d" || !plan);
  const drawingViews = (
    <SegmentedControl<string>
      aria-label={t("drawingView")}
      value={showing3d ? "3d" : "plan"}
      onValueChange={(v) => setDrawingView(v === "plan" ? "plan" : "3d")}
    >
      {scene ? <SegmentedControlItem value="3d">{t("view3d")}</SegmentedControlItem> : null}
      <SegmentedControlItem value="plan" aria-disabled={drawing ? undefined : true}>
        {t("plan")}
      </SegmentedControlItem>
      <SegmentedControlItem
        value="elevation"
        aria-disabled
        title={t("soon")}
        className={scene ? "max-md:hidden" : undefined}
      >
        {t("elevation")}
      </SegmentedControlItem>
    </SegmentedControl>
  );
  // Board G26: the 3D view stands on its own, its controls over it; board G2: the 2D drawing in a card.
  const drawingCard =
    scene && showing3d ? (
      <SceneView
        spec={scene}
        label={t("view3dLabel", { product: productName })}
        caption={t("view3dCaption", { hash })}
        modes={drawingViews}
        fallback={plan}
      />
    ) : drawing ? (
      <Card padding="drawing" gap="xs" className={scene ? undefined : "max-md:hidden"}>
        <div className="flex items-center gap-2">
          <p className="flex-1 font-mono text-mono-label font-medium tracking-wide text-muted-foreground uppercase">
            {t("drawing")}
          </p>
          {drawingViews}
        </div>
        {plan}
      </Card>
    ) : null;

  // Guided (this) or compact (board G23, not built yet: it keeps the board's look and says so, as the frame's
  // sections do; the value stays guided). Made once, so the header isn't set again on every choice.
  const modes = useMemo(
    () => (
      <SegmentedControl<string> aria-label={t("mode")} value="guided">
        <SegmentedControlItem value="guided">{t("guided")}</SegmentedControlItem>
        <SegmentedControlItem value="compact" aria-disabled title={t("soon")}>
          {t("compact")}
          <Badge variant="solid" size="sm">
            {t("compactRelease")}
          </Badge>
        </SegmentedControlItem>
      </SegmentedControl>
    ),
    [t],
  );

  const go = (to: number) => {
    const next = shown[to];
    if (next) setStepId(next.id);
  };

  const notes = (
    <>
      {evaluation.missing.length ? (
        <p className="text-caption text-muted-foreground">
          {t("missing", { list: evaluation.missing.map((id) => defs.get(id)?.label ?? id).join(", ") })}
        </p>
      ) : null}
      {evaluation.violations.map((v) => (
        <p key={`v-${v.id}`} className="text-caption text-destructive">
          {v.kind === "lookahead" ? t("lookahead") : explanationText(v, locale)}
        </p>
      ))}
      {evaluation.warnings.map((w) => (
        <p key={`w-${w.id}`} className="text-caption text-muted-foreground">
          {explanationText(w, locale)}
        </p>
      ))}
      {saved && dirty ? <p className="text-caption text-muted-foreground">{t("unsaved")}</p> : null}
      {saved?.outdated ? <p className="text-caption text-muted-foreground">{t("outdated")}</p> : null}
      {quoteError ? <p className="text-caption text-destructive">{quoteError}</p> : null}
    </>
  );

  return (
    <div className="flex min-h-0 flex-1">
      <FramePage
        crumb={saved ? [saved.code] : [productName]}
        title={saved ? saved.code : productCode}
        detail={saved ? productName : t("title")}
        back={saved ? "/app/configurations" : "/app/configure"}
        tools={modes}
      />
      <SaveDialog
        open={saving !== false}
        onOpenChange={(open) => setSaving(open ? "save" : false)}
        versionId={versionId}
        saved={saved}
        selections={selections}
        defaultName={saved?.name ?? productName}
        onSaved={saving === "quote" ? quoteSaved : undefined}
      />
      <nav
        aria-label={t("steps")}
        className="flex w-57.5 flex-none flex-col gap-2.5 border-e border-border px-3 py-4 max-md:hidden"
      >
        <p className="px-2.5 font-mono text-mono-label font-medium tracking-wide text-muted-foreground uppercase">
          {saved ? saved.name : productName}
        </p>
        <Stepper
          variant="rail"
          orientation="vertical"
          order={order}
          completed={completed}
          value={current?.id}
          onValueChange={(v) => setStepId(v)}
        >
          <StepperList>
            {shown.map((s) => (
              <StepperItem key={s.id} value={s.id}>
                <StepperStep>
                  <StepperIndicator />
                  <span className="flex min-w-0 flex-col">
                    <StepperTitle>{s.label}</StepperTitle>
                    <StepperDescription>{summary(s)}</StepperDescription>
                  </span>
                </StepperStep>
              </StepperItem>
            ))}
          </StepperList>
        </Stepper>
      </nav>

      <div className="flex min-w-0 flex-1 flex-col gap-4 px-7 py-5 max-md:gap-3.5 max-md:px-4 max-md:pt-4 max-md:pb-0">
        <Stepper variant="rail" order={order} value={current?.id} interactive={false} className="md:hidden">
          <StepperProgress>
            {({ index: i, count }) => t("stepOfTitle", { index: i + 1, count, title: shown[i]?.label ?? "" })}
          </StepperProgress>
        </Stepper>
        {current ? (
          <PageHeader
            size="step"
            as="h2"
            className="max-md:hidden"
            eyebrow={t("stepOf", { index: index + 1, count: shown.length })}
            title={current.label}
            actions={
              <>
                <Button variant="outline" disabled={index === 0} onClick={() => go(index - 1)}>
                  <Icon name="chevron-left" />
                  {t("back")}
                </Button>
                <Button disabled={index >= shown.length - 1} onClick={() => go(index + 1)}>
                  {t("next")}
                </Button>
              </>
            }
          />
        ) : null}

        {scene ? drawingCard : null}

        {measures.length ? (
          <div className="grid gap-3.5 md:grid-cols-2">
            {measures.map((id) => {
              const def = defs.get(id);
              const state = stateOf(id);
              if (!def || !state) return null;
              return (
                <NumberField
                  key={id}
                  def={def}
                  state={state}
                  selected={selections[id]}
                  onChange={(v) => set(id, v)}
                  why={why}
                  number={number}
                />
              );
            })}
          </div>
        ) : null}

        <FieldGroup gap={16}>
          {own.map((id) => {
            const def = defs.get(id);
            const state = stateOf(id);
            if (!def || !state) return null;
            return (
              <AttributeField
                key={id}
                def={def}
                state={state}
                selected={selections[id]}
                onChange={(v) => set(id, v)}
                why={why}
                number={number}
                delta={(option) => delta(id, option)}
              />
            );
          })}
        </FieldGroup>

        {scene ? null : drawingCard}

        <div className="flex flex-col gap-1.5 md:hidden">{notes}</div>

        {/* The phone's bar: the price as it stands and the way on. */}
        <div className="sticky bottom-0 -mx-4 mt-auto flex items-center gap-3 border-t border-border bg-background px-4 pt-3 pb-7 md:hidden">
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="font-mono text-subheading font-medium tabular-nums">
              {quote.ok ? money(quote.net) : "—"}
            </span>
            <span className="font-mono text-mono-label text-muted-foreground">{stampShort}</span>
          </span>
          {index < shown.length - 1 ? (
            <Button size="lg" onClick={() => go(index + 1)}>
              {t("next")}
            </Button>
          ) : (
            <Button size="lg" disabled={!canQuote} onClick={addToQuote}>
              {t("addToQuote")}
            </Button>
          )}
        </div>
      </div>

      <aside
        aria-label={t("summary")}
        className="flex w-85 flex-none flex-col gap-3.5 border-s border-border p-5 max-md:hidden"
      >
        <p className="font-mono text-mono-label font-medium tracking-wide text-muted-foreground uppercase">
          {t("summary")}
        </p>
        {quote.ok ? (
          <>
            <dl className="flex flex-col border-b border-border-muted pb-1.5">
              {quote.lines.map((l) => (
                <div key={l.id} className="flex gap-2.5 py-1.5 text-label">
                  <dt className="flex-1 text-secondary-foreground">{l.label}</dt>
                  <dd className="font-mono tabular-nums">{money(l.amount)}</dd>
                </div>
              ))}
            </dl>
            <p className="flex items-baseline gap-2">
              <span className="flex-1 text-label text-muted-foreground">{t("listPrice")}</span>
              <span className="font-mono text-figure-lg font-medium tracking-tight tabular-nums">
                {money(quote.net)}
              </span>
            </p>
          </>
        ) : (
          <p className="text-label text-muted-foreground">{t("priceUnavailable")}</p>
        )}
        <p className="flex flex-wrap gap-1.5">
          <Badge size="code" variant={evaluation.status === "invalid" ? "destructive" : valid ? "success" : "warning"}>
            {valid ? <Icon name="check" /> : null}
            {valid ? stamp : st(`statuses.${evaluation.status}`)}
          </Badge>
          {saved ? (
            <Badge size="code" variant="neutral">
              {saved.code}
            </Badge>
          ) : null}
        </p>
        <p className="text-caption text-muted-foreground">{t("engineHint")}</p>
        {notes}
        <div className="mt-auto flex flex-col gap-2">
          <Button disabled={!canQuote} onClick={addToQuote}>
            <Icon name="receipt" />
            {quoting ? t("quoting") : t("addToQuote")}
          </Button>
          <Button variant="outline" onClick={() => setSaving("save")}>
            <Icon name="save" />
            {t("saveConfiguration")}
          </Button>
        </div>
      </aside>
    </div>
  );
}

function SaveDialog({
  open,
  onOpenChange,
  versionId,
  saved,
  selections,
  defaultName,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  versionId: string;
  saved: SavedConfiguration | undefined;
  selections: Selections;
  defaultName: string;
  /** Saved on the way to a quote: what to do with the configuration once it is saved. */
  onSaved?: (id: string) => void;
}) {
  const t = useTranslations("Configure");
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function save(formData: FormData) {
    const name = String(formData.get("name") ?? "");
    setError(null);
    start(async () => {
      const r = await saveConfigurationAction({ versionId, configurationId: saved?.id, name, selections });
      if (!r.ok) return setError(r.code === "invalid" ? t("saveInvalid") : t("saveError"));
      onOpenChange(false);
      if (onSaved) onSaved(r.id);
      else if (saved) router.refresh();
      else router.push(`/app/configurations/${r.id}`);
    });
  }

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={onOpenChange}
      title={saved ? t("saveTitleExisting", { code: saved.code }) : t("saveTitle")}
      description={t("saveDescription")}
    >
      <form action={save} className="pb-4">
        <FieldGroup>
          <Field data-invalid={error ? true : undefined}>
            <FieldLabel htmlFor="configuration-name">{t("name")}</FieldLabel>
            <Input
              id="configuration-name"
              name="name"
              required
              maxLength={200}
              defaultValue={defaultName}
              autoComplete="off"
              aria-invalid={error ? true : undefined}
            />
            {error ? <FieldError>{error}</FieldError> : null}
          </Field>
          <Button type="submit" disabled={pending}>
            {pending ? t("saving") : t("save")}
          </Button>
        </FieldGroup>
      </form>
    </ResponsiveDialog>
  );
}

type FieldProps = {
  def: Attr;
  state: AttributeState;
  selected: SelectionValue | undefined;
  onChange: (v: SelectionValue | undefined) => void;
  why: (b: Explanation | "selected-other" | undefined) => string;
  number: (n: number) => string;
};

/**
 * A number. At rest it reads as the boards write a measure, grouped and with its unit ("4.000 mm"); while someone
 * types in it, it holds the bare digits. Under it, the range the other choices leave it.
 */
function NumberField({ def, state, selected, onChange, why, number }: FieldProps) {
  const t = useTranslations("Configure");
  // What is being typed, as typed (null at rest): a half-typed number is never thrown away.
  const [draft, setDraft] = useState<string | null>(null);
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
  const shown = draft ?? (typeof selected === "number" ? `${number(selected)}${unit ? ` ${unit}` : ""}` : "");
  return (
    <Field>
      <FieldLabel htmlFor={def.id}>
        {label} {source ? <Badge variant="outline">{source}</Badge> : null}
      </FieldLabel>
      <Input
        id={def.id}
        type="text"
        inputMode="decimal"
        autoComplete="off"
        // A proposed measure reads as a chosen one does ("4.000 mm"), only greyed.
        placeholder={typeof state.value === "number" ? `${number(state.value)}${unit ? ` ${unit}` : ""}` : undefined}
        value={shown}
        onFocus={() => setDraft(bare)}
        onBlur={() => setDraft(null)}
        onChange={(e) => {
          setDraft(e.target.value);
          const raw = e.target.value.trim().replace(",", ".");
          const n = Number(raw);
          if (raw === "") onChange(undefined);
          else if (Number.isFinite(n)) onChange(n);
        }}
      />
      {r ? (
        <FieldDescription size="hint">
          <span className="max-md:hidden">{t("rangeHint", range)}</span>
          <span className="md:hidden">{t("rangeHintShort", range)}</span>
          {limit ? ` · ${t("limitedBy", { message: why(limit) })}` : ""}
        </FieldDescription>
      ) : null}
    </Field>
  );
}

function AttributeField(props: FieldProps & { delta: (option: string) => string | null }) {
  const { def, state, selected, onChange, why, delta } = props;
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
        <FieldLegend variant="label" className="max-md:sr-only">
          {label} {source ? <Badge variant="outline">{source}</Badge> : null}
        </FieldLegend>
        <RadioGroup value={value} onValueChange={(v) => onChange(v as string)} variant="options">
          {def.options.map((o) => {
            const opt = state.options?.find((x) => x.id === o.id);
            const allowed = opt?.allowed ?? true;
            const cost = allowed ? delta(o.id) : null;
            return (
              <Label
                key={o.id}
                variant="option"
                // Picking the proposed option makes it a choice (board G26): the radio group alone sees no change.
                onClick={() => {
                  if (allowed && selected === undefined && value === o.id) onChange(o.id);
                }}
              >
                <span className="flex items-center gap-2">
                  <RadioGroupItem variant="check" value={o.id} disabled={!allowed && value !== o.id} />
                  <span className="flex-1 font-medium">{o.label ?? o.id}</span>
                  {allowed ? null : <Icon name="lock" />}
                </span>
                {o.description ? <span className="text-caption text-muted-foreground">{o.description}</span> : null}
                {allowed ? (
                  cost ? (
                    <span className="font-mono text-caption text-muted-foreground tabular-nums">{cost}</span>
                  ) : null
                ) : (
                  <Why reason={why(opt?.because)} />
                )}
              </Label>
            );
          })}
        </RadioGroup>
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

/** Why an option is out of reach: the rule or the constraint that rules it out, on a click. */
function Why({ reason }: { reason: string }) {
  const t = useTranslations("Configure");
  return (
    <Popover>
      <PopoverTrigger render={<Button variant="link" size="inline" className="self-start" />}>
        <Icon name="circle-help" />
        {t("whyUnavailable")}
      </PopoverTrigger>
      <PopoverContent>{reason}</PopoverContent>
    </Popover>
  );
}
