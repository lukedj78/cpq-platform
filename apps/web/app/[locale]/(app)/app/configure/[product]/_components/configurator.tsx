"use client";

import {
  type AttributeState,
  availableValues,
  buildScene,
  type ChoicePreview,
  compile,
  type DraftDocument,
  describeVisual,
  type Explanation,
  evaluate,
  explanationText,
  offeredOptions,
  type PartLibrary,
  previewChoice,
  price,
  type Selections,
  type SelectionValue,
} from "@cpq-platform/engine";
import { Badge } from "@cpq-platform/ui/components/badge";
import { Button } from "@cpq-platform/ui/components/button";
import { Card } from "@cpq-platform/ui/components/card";
import { Checkbox } from "@cpq-platform/ui/components/checkbox";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@cpq-platform/ui/components/collapsible";
import { DescriptionItem, DescriptionList } from "@cpq-platform/ui/components/description-list";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogMedia,
  DialogTitle,
} from "@cpq-platform/ui/components/dialog";
import { Drawer, DrawerContent, DrawerFooter, DrawerHeader, DrawerTitle } from "@cpq-platform/ui/components/drawer";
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
import { Slider } from "@cpq-platform/ui/components/slider";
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
import { cn } from "@cpq-platform/ui/lib/cn";
import { useLocale, useTranslations } from "next-intl";
import { useMemo, useState, useTransition } from "react";
import { flushSync } from "react-dom";
import { FramePage } from "@/components/app/app-frame";
import { asked } from "@/components/configure/asked";
import { SceneView } from "@/components/configure/scene-view";
import { hasSwatches, SwatchOptions } from "@/components/configure/swatch-options";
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
 * Board G27 lays it out as a guided flow: the steps across the top (one per module of the model, the
 * choices outside any module first), the product drawn large on the left, one step at a time on the
 * right, and the price as the engine computes it in a bar at the bottom, its lines a click away.
 */
export interface SavedConfiguration {
  id: string;
  code: string;
  name: string;
  selections: Selections;
  /** A newer version of the product exists; this configuration stays on its own. */
  outdated: boolean;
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
  const cm = useMemo(() => compile(document.model), [document]);
  const [selections, setSelections] = useState<Selections>(saved?.selections ?? {});
  // Measures typed past their limits: they stay in their field, marked, and never reach the engine. The price and
  // the drawing go on showing the last configuration that holds.
  const [rejected, setRejected] = useState<Record<string, number>>({});
  const [detail, setDetail] = useState(false);
  const [saving, setSaving] = useState<false | "save" | "quote">(false);
  const router = useRouter();
  const [quoting, startQuote] = useTransition();
  const [quoteError, setQuoteError] = useState<string | null>(null);
  // A quote is made from what is saved: unsaved changes are saved first.
  const dirty = saved ? JSON.stringify(saved.selections) !== JSON.stringify(selections) : true;
  const run = useMemo(() => {
    const domain = availableValues(cm, selections);
    const evaluation = evaluate(cm, selections);
    const quote = price(cm, document.priceLists, selections, { date: today });
    return { domain, evaluation, quote };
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
  // What the choices before it already rule out isn't shown at all, and a question left with one answer isn't asked.
  const offered = useMemo(() => offeredOptions(cm, selections), [cm, selections]);
  const question = (id: string) => {
    const def = defs.get(id);
    return def && shownAttr(id) ? asked(def, offered[id], selections[id] ?? states.get(id)?.value) : null;
  };
  const asks = (id: string) => question(id) !== null;
  const stateOf = (id: string): AttributeState | undefined => {
    const a = states.get(id);
    const free = ranges.get(id);
    return a && free ? { ...a, ...free } : a;
  };
  const numeric = (id: string) => ["integer", "decimal", "quantity"].includes(defs.get(id)?.type ?? "");
  /** How a number breaks its limits: past the most or the least the other choices leave it, or not a whole one. */
  const breach = (id: string, n: number): Breach | null => {
    const def = defs.get(id);
    const range = stateOf(id)?.range;
    if (range && n > range.max) return { kind: "max", limit: range.max, because: range.maxBecause };
    if (range && n < range.min) return { kind: "min", limit: range.min, because: range.minBecause };
    const whole = def?.type === "integer" || (def?.type === "quantity" && def.integer);
    return whole && !Number.isInteger(n) ? { kind: "whole" } : null;
  };
  // Another choice may have made room for a measure turned down before: it goes in now.
  const fits = Object.entries(rejected).find(([id, n]) => !breach(id, n));
  if (fits) {
    const [id, n] = fits;
    setRejected(({ [id]: _in, ...rest }) => rest);
    setSelections((x) => ({ ...x, [id]: n }));
  }
  const typed = (id: string) => rejected[id] ?? selections[id];
  const wrong = document.model.attributes
    .map((a) => a.id)
    .filter((id) => {
      const n = numeric(id) && shownAttr(id) ? typed(id) : undefined;
      return typeof n === "number" && breach(id, n) !== null;
    });
  const number = (n: number) => new Intl.NumberFormat(locale, { useGrouping: "always" }).format(n);
  const money = (minor: string | number | bigint) =>
    quote.ok ? formatMinor(String(minor), quote.currency, locale) : String(minor);

  // The steps: the choices outside any module, then one per module, each only while something in it is asked.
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
  const shown = steps.filter((s) => s.attrs.some(asks));
  const [stepId, setStepId] = useState<string | undefined>(undefined);
  const index = Math.max(
    0,
    shown.findIndex((s) => s.id === stepId),
  );
  const current = shown[index];
  // What a rule already decided (a switch it holds) comes after what is left to choose (board G27).
  const held = (id: string) => {
    const s = states.get(id);
    return (
      defs.get(id)?.type === "boolean" && Boolean(s?.options?.some((o) => o.id === !(s.value ?? false) && !o.allowed))
    );
  };
  const visible = current ? current.attrs.filter(asks) : [];
  const own = [...visible.filter((id) => !held(id)), ...visible.filter(held)];

  // What each option of this step would change, as the engine works it out: an option that clashes with other choices
  // can still be taken, once what gives way has been seen (board G27).
  const previews = useMemo(() => {
    const out = new Map<string, ChoicePreview | null>();
    for (const a of document.model.attributes)
      if (a.type === "enum" && current?.attrs.includes(a.id))
        for (const o of a.options)
          if (offered[a.id]?.includes(o.id)) out.set(`${a.id}:${o.id}`, previewChoice(cm, selections, a.id, o.id));
    return out;
  }, [cm, document, selections, current, offered]);
  const [change, setChange] = useState<Change | null>(null);
  const [changing, setChanging] = useState(false);

  // The measure being set, and the choices as they were before: what it changes besides itself is said under it, as it
  // changes (the central post, past the width that calls for it).
  const [edited, setEdited] = useState<{ id: string; from: Selections } | null>(null);
  const alsoChanged = useMemo(() => {
    const now = edited ? selections[edited.id] : undefined;
    if (!edited || now === undefined) return [];
    const changes = previewChoice(cm, edited.from, edited.id, now)?.changes ?? [];
    return changes.map((c) => c.attr).filter((id) => id !== edited.id);
  }, [cm, edited, selections]);

  const set = (id: string, v: SelectionValue | undefined) => {
    setEdited((e) => (numeric(id) ? (e?.id === id ? e : { id, from: selections }) : null));
    setRejected(({ [id]: _was, ...rest }) => rest);
    setSelections((s) => {
      const next = { ...s };
      if (v === undefined || v === "" || (typeof v === "number" && Number.isNaN(v))) delete next[id];
      else next[id] = v;
      return next;
    });
  };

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
    if (step.attrs.some((id) => wrong.includes(id))) return t("toFix");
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
      } else if (def.type === "enum") words.push(def.options.find((o) => o.id === v)?.label ?? String(v));
      else if (def.type === "multiEnum" && Array.isArray(v))
        words.push(...v.map((x) => def.options.find((o) => o.id === x)?.label ?? x));
      else if ((def.type === "integer" || def.type === "decimal") && typeof v === "number") words.push(number(v));
    }
    const text = [sizes.length ? `${sizes.join(" × ")} ${unit}`.trim() : "", ...words].filter(Boolean).join(", ");
    return text || t("toChoose");
  };
  // A step is done when everything it asks for is chosen, or forced by what was chosen.
  const done = (step: Step) => {
    const open = step.attrs.filter((id) => asks(id) && defs.get(id)?.type !== "boolean");
    return open.length > 0 && open.every((id) => selections[id] !== undefined || decided(id) !== undefined);
  };
  const stepErrors = shown.filter((s) => s.attrs.some((id) => wrong.includes(id))).map((s) => s.id);
  const completed = shown.filter((s) => s !== current && done(s) && !stepErrors.includes(s.id)).map((s) => s.id);
  const order = shown.map((s) => s.id);

  const signed = (d: bigint) => (d > 0n ? `+${money(d)}` : `−${money(-d)}`);
  // What choosing another option would change in the price, always with its sign; nothing when it can't be priced.
  const delta = (id: string, option: string) => {
    const preview = previews.get(`${id}:${option}`);
    if (!quote.ok || !preview) return null;
    const other = price(cm, document.priceLists, preview.selections, { date: today });
    if (!other.ok) return null;
    const d = BigInt(other.net) - BigInt(quote.net);
    if (d === 0n) return option === (selections[id] ?? states.get(id)?.value) ? t("included") : t("samePrice");
    return signed(d);
  };

  const valueText = (id: string, v: SelectionValue | undefined) => {
    const def = defs.get(id);
    if (v === undefined) return def?.type === "boolean" ? t("absent") : t("toChoose");
    if (typeof v === "boolean") return v ? t("present") : t("absent");
    if (typeof v === "number") return `${number(v)}${def?.type === "quantity" ? ` ${def.unit}` : ""}`;
    const option = (x: string) =>
      (def?.type === "enum" || def?.type === "multiEnum" ? def.options.find((o) => o.id === x)?.label : undefined) ?? x;
    return Array.isArray(v) ? v.map(option).join(", ") || t("absent") : option(v);
  };
  const label = (id: string) => defs.get(id)?.label ?? id;
  /** A value as it is now, by name: "Montante centrale (presente)". */
  const nowText = (id: string) => {
    const v = states.get(id)?.value;
    const text = valueText(id, v);
    return `${label(id)} (${v === undefined || typeof v === "boolean" ? text.toLocaleLowerCase(locale) : text})`;
  };
  /** An option picked: taken at once when nothing else has to give way, else shown first with all it changes. */
  const choose = (id: string, v: SelectionValue | undefined) => {
    const preview = typeof v === "string" ? previews.get(`${id}:${v}`) : undefined;
    if (!preview?.gaveWay.length) return set(id, v);
    const after = price(cm, document.priceLists, preview.selections, { date: today });
    const d = after.ok && quote.ok ? BigInt(after.net) - BigInt(quote.net) : 0n;
    setChange({
      title: t("changeTitle", { choice: valueText(id, v), count: preview.changes.length - 1 }),
      because: preview.because ? why(preview.because) : "",
      rows: preview.changes.map((c) => ({
        id: c.attr,
        label: label(c.attr),
        from: valueText(c.attr, c.from),
        to: valueText(c.attr, c.to),
        mono: numeric(c.attr),
      })),
      price: after.ok ? formatMinor(after.net, after.currency, locale) : null,
      delta: d === 0n ? null : signed(d),
      saves: d < 0n,
      selections: preview.selections,
      gaveWay: preview.gaveWay,
    });
    setChanging(true);
  };
  const acceptChange = () => {
    if (!change) return;
    setEdited(null);
    setSelections(change.selections);
    setRejected((x) => Object.fromEntries(Object.entries(x).filter(([id]) => !change.gaveWay.includes(id))));
    setChanging(false);
  };

  const valid = evaluation.status.startsWith("valid");
  const canQuote = quote.ok && valid && !quoting && wrong.length === 0;
  // The first measure to put right, by name: what the price and the drawing wait for.
  const fix = wrong[0] ? (defs.get(wrong[0])?.label ?? wrong[0]) : null;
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

  // What the drawing still shows of a measure past its limit.
  const staleNotice = (id: string) => {
    const v = selections[id] ?? states.get(id)?.value;
    const def = defs.get(id);
    if (typeof v !== "number" || breach(id, v)) return undefined;
    return t("drawingStale", { value: `${number(v)}${def?.type === "quantity" ? ` ${def.unit}` : ""}` });
  };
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
        modes={drawingViews}
        notice={wrong[0] ? staleNotice(wrong[0]) : undefined}
        fallback={plan}
        className="md:h-full md:min-h-80"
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

  const next = shown[index + 1];
  const stuck = current !== undefined && stepErrors.includes(current.id);
  const [phoneDetail, setPhoneDetail] = useState(false);
  // One panel at a time on a phone: the drawer closes before the dialog it leads to.
  const fromDrawer = (then: () => void) => {
    setPhoneDetail(false);
    then();
  };
  // The price, line by line, as the engine gives it.
  const lines = (className: string) =>
    quote.ok ? (
      <dl className={className}>
        {quote.lines.map((l) => (
          <div key={l.id} className="flex gap-2.5 text-label">
            <dt className="flex-1 text-secondary-foreground">{l.label}</dt>
            <dd className="font-mono tabular-nums">{money(l.amount)}</dd>
          </div>
        ))}
      </dl>
    ) : null;
  // The version that gave this price, for whoever checks it: here, not in the way of the choices.
  const engineStamp = (
    <p className="text-caption text-muted-foreground">
      {t("pricedBy")} <span className="font-mono">{t("engineVersion", { number: versionNumber, hash })}</span>
    </p>
  );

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
    <div className="flex min-h-0 flex-1 flex-col">
      <FramePage
        crumb={saved ? [saved.code] : [productName]}
        title={saved ? saved.code : productCode}
        detail={saved ? productName : t("title")}
        back={saved ? "/app/configurations" : "/app/configure"}
        tools={modes}
      />
      {change ? (
        <ChangeDialog open={changing} onOpenChange={setChanging} change={change} onAccept={acceptChange} />
      ) : null}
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
        className="flex h-16 flex-none items-center border-b border-border px-3 max-md:hidden"
      >
        <Stepper
          variant="rail"
          order={order}
          completed={completed}
          errors={stepErrors}
          labels={{ completed: t("stepDone"), error: t("toFix") }}
          value={current?.id}
          onValueChange={(v) => setStepId(v)}
        >
          <StepperList>
            {shown.map((s) => (
              <StepperItem key={s.id} value={s.id}>
                <StepperStep>
                  <StepperIndicator>
                    {stepErrors.includes(s.id) ? <Icon name="circle-alert" /> : undefined}
                  </StepperIndicator>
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

      <div
        className={cn(
          "flex min-h-0 flex-1 flex-col max-md:gap-3.5 max-md:px-4 max-md:pt-4",
          drawingCard && "md:grid md:grid-cols-[minmax(0,6fr)_minmax(0,4fr)] md:grid-rows-[minmax(0,1fr)]",
        )}
      >
        <Stepper
          variant="rail"
          order={order}
          errors={stepErrors}
          value={current?.id}
          interactive={false}
          className="md:hidden"
        >
          <StepperProgress>
            {({ index: i, count }) => t("stepOfTitle", { index: i + 1, count, title: shown[i]?.label ?? "" })}
          </StepperProgress>
        </Stepper>

        {drawingCard ? (
          <div className={cn("min-w-0 md:overflow-y-auto md:p-5", scene ? undefined : "max-md:hidden")}>
            {drawingCard}
          </div>
        ) : null}

        <section
          aria-label={t("choices")}
          className={cn(
            "flex min-h-0 min-w-0 flex-col",
            drawingCard ? "md:border-s md:border-border" : "md:mx-auto md:w-full md:max-w-160 md:flex-1",
          )}
        >
          <div className="flex flex-1 flex-col gap-4 md:overflow-y-auto md:p-5">
            {current ? (
              <PageHeader
                size="section"
                as="h2"
                className="max-md:hidden"
                eyebrow={t("stepOf", { index: index + 1, count: shown.length })}
                title={current.label}
              />
            ) : null}
            <div className="flex flex-col gap-4 max-md:gap-3.5">
              {own.map((id) => {
                const def = question(id);
                const state = stateOf(id);
                if (!def || !state) return null;
                return (
                  <AttributeField
                    key={id}
                    def={def}
                    state={state}
                    selected={selections[id]}
                    onChange={(v) => choose(id, v)}
                    typed={typed(id)}
                    breach={(n) => breach(id, n)}
                    onReject={(n) => setRejected((x) => ({ ...x, [id]: n }))}
                    also={edited?.id === id ? alsoChanged.map(nowText) : []}
                    why={why}
                    number={number}
                    delta={(option) => delta(id, option)}
                    preview={(option) => {
                      const p = previews.get(`${id}:${option}`);
                      return p ? { alsoChanges: p.gaveWay.map(label) } : null;
                    }}
                  />
                );
              })}
            </div>
            <div className="flex flex-col gap-1.5 empty:hidden">{notes}</div>
          </div>
          <div className="flex flex-none justify-between gap-2 px-5 pt-3 pb-5 max-md:hidden">
            {index > 0 ? (
              <Button variant="outline" onClick={() => go(index - 1)}>
                <Icon name="chevron-left" />
                {t("back")}
              </Button>
            ) : null}
            {next ? (
              <Button className="ms-auto" disabled={stuck} onClick={() => go(index + 1)}>
                {t("nextTo", { step: next.label })}
              </Button>
            ) : null}
          </div>
        </section>
      </div>

      {/* The price as it stands, always in view: its lines open above it and may stay open. */}
      <aside aria-label={t("priceBar")} className="flex-none border-t border-border bg-background max-md:hidden">
        <Collapsible open={detail && quote.ok} onOpenChange={setDetail}>
          <CollapsibleContent>
            <div className="flex max-h-60 min-h-27 flex-col justify-between gap-3 overflow-y-auto border-b border-border-muted px-5 pt-4 pb-3.5">
              {lines("grid grid-cols-2 gap-x-12 gap-y-2.5")}
              {engineStamp}
            </div>
          </CollapsibleContent>
          <div className="flex min-h-17.75 flex-wrap items-center gap-x-3.5 gap-y-2 px-5 py-2">
            {quote.ok ? (
              <>
                <span
                  className={cn(
                    "font-mono text-figure-lg font-medium tracking-tight tabular-nums",
                    fix && "text-subtle-foreground",
                  )}
                >
                  {money(quote.net)}
                </span>
                {fix ? (
                  <span className="text-label text-destructive">{t("priceStale", { field: fix })}</span>
                ) : (
                  <span className="text-label text-muted-foreground max-xl:sr-only">{t("listPriceShort")}</span>
                )}
                <CollapsibleTrigger render={<Button variant="link-plain" />}>
                  {detail ? t("hideDetail") : t("showDetail")}
                  <Icon name={detail ? "chevron-down" : "chevron-up"} />
                </CollapsibleTrigger>
              </>
            ) : (
              <>
                <Badge size="code" variant={evaluation.status === "invalid" ? "destructive" : "warning"}>
                  {st(`statuses.${evaluation.status}`)}
                </Badge>
                <span className="text-label text-muted-foreground">{t("priceUnavailable")}</span>
              </>
            )}
            {saved ? (
              <Badge size="code" variant="neutral">
                {saved.code}
              </Badge>
            ) : null}
            <span className="ms-auto flex flex-none gap-3.5">
              <Button variant="outline" disabled={wrong.length > 0} onClick={() => setSaving("save")}>
                <Icon name="save" />
                {t("saveConfiguration")}
              </Button>
              <Button variant={next ? "outline" : "default"} disabled={!canQuote} onClick={addToQuote}>
                <Icon name="receipt" />
                {quoting ? t("quoting") : t("addToQuote")}
              </Button>
            </span>
          </div>
        </Collapsible>
      </aside>

      {/* The phone's bar: the price as it stands, its lines in a drawer, and the way on. */}
      <div className="sticky bottom-0 mt-auto flex items-center gap-3 border-t border-border bg-background px-4 pt-3 pb-7 md:hidden">
        <span className="flex min-w-0 flex-1 flex-col items-start">
          <span className={cn("font-mono text-subheading font-medium tabular-nums", fix && "text-subtle-foreground")}>
            {quote.ok ? money(quote.net) : "—"}
          </span>
          {fix ? (
            <span className="text-caption text-destructive">{t("toFixField", { field: fix })}</span>
          ) : quote.ok ? (
            <Button variant="link" size="inline" onClick={() => setPhoneDetail(true)}>
              {t("showDetail")}
              <Icon name="chevron-up" />
            </Button>
          ) : (
            <span className="text-caption text-muted-foreground">{st(`statuses.${evaluation.status}`)}</span>
          )}
        </span>
        {next ? (
          <Button size="bar-end" disabled={stuck} onClick={() => go(index + 1)}>
            {t("next")}
          </Button>
        ) : (
          <Button size="bar-end" disabled={!canQuote} onClick={addToQuote}>
            {t("addToQuote")}
          </Button>
        )}
      </div>
      <Drawer open={phoneDetail && quote.ok} onOpenChange={setPhoneDetail}>
        <DrawerContent>
          <DrawerHeader>
            <DrawerTitle>{t("priceDetail")}</DrawerTitle>
          </DrawerHeader>
          <div className="flex flex-col gap-3.5 px-4 pb-3">
            {lines("flex flex-col divide-y divide-border-muted *:py-2")}
            <p className="flex items-baseline gap-2">
              <span className="flex-1 text-label text-muted-foreground">{t("listPriceShort")}</span>
              <span className="font-mono text-figure font-medium tabular-nums">{quote.ok ? money(quote.net) : ""}</span>
            </p>
            {engineStamp}
          </div>
          <DrawerFooter>
            <Button size="lg" disabled={!canQuote} onClick={() => fromDrawer(addToQuote)}>
              <Icon name="receipt" />
              {t("addToQuote")}
            </Button>
            <Button
              size="lg"
              variant="outline"
              disabled={wrong.length > 0}
              onClick={() => fromDrawer(() => setSaving("save"))}
            >
              <Icon name="save" />
              {t("saveConfiguration")}
            </Button>
          </DrawerFooter>
        </DrawerContent>
      </Drawer>
    </div>
  );
}

/** A choice waiting for a yes: what it changes, before and after, and the price it leads to. */
type Change = {
  title: string;
  because: string;
  rows: { id: string; label: string; from: string; to: string; mono: boolean }[];
  price: string | null;
  delta: string | null;
  saves: boolean;
  selections: Selections;
  gaveWay: string[];
};

/** Board G27 «cambia»: nothing changes until it is accepted. */
function ChangeDialog({
  open,
  onOpenChange,
  change,
  onAccept,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  change: Change;
  onAccept: () => void;
}) {
  const t = useTranslations("Configure");
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="form" dock="sheet" closeLabel={t("changeClose")}>
        <DialogHeader>
          <DialogMedia>
            <Icon name="triangle-alert" />
          </DialogMedia>
          <DialogTitle>{change.title}</DialogTitle>
        </DialogHeader>
        <DialogDescription>
          {change.because ? `${change.because.replace(/\.$/, "")}. ` : ""}
          {t("restStays")}
        </DialogDescription>
        <DescriptionList variant="changes">
          {change.rows.map((r) => (
            <DescriptionItem key={r.id} term={r.label} mono={r.mono}>
              <span className="text-muted-foreground">{r.from}</span>
              <Icon name="chevron-right" />
              <span>{r.to}</span>
            </DescriptionItem>
          ))}
        </DescriptionList>
        <div className="flex items-baseline gap-2.5">
          <span className="flex-1 text-muted-foreground">{t("newPrice")}</span>
          {change.delta ? (
            <span
              className={cn(
                "font-mono text-label tabular-nums",
                change.saves ? "text-success" : "text-muted-foreground",
              )}
            >
              {change.delta}
            </span>
          ) : null}
          <span className="font-mono text-figure font-medium tabular-nums">{change.price ?? t("priceLater")}</span>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            {t("changeCancel")}
          </Button>
          <Button onClick={onAccept}>{t("changeAccept")}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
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

/**
 * The slider's step: the first of 1, 2, 5, 10, 20, 50… that takes about a hundred steps to cross the range, so a drag
 * lands on round numbers (4.000 mm, not 4.007). Only the slider's: any number can still be typed.
 */
const slideStep = (min: number, max: number, whole: boolean) => {
  const least = (max - min) / 100;
  const ten = 10 ** Math.floor(Math.log10(least));
  const step = ([1, 2, 5].find((n) => n * ten >= least) ?? 10) * ten;
  return whole ? Math.max(1, step) : step;
};

/** A number out of its limits: past the most or the least it may be, with what sets that limit, or not whole. */
type Breach = { kind: "max" | "min"; limit: number; because?: Explanation } | { kind: "whole" };

type FieldProps = {
  def: Attr;
  state: AttributeState;
  selected: SelectionValue | undefined;
  onChange: (v: SelectionValue | undefined) => void;
  /** What a number's field holds: the choice, or a number turned down because it is out of its limits. */
  typed: SelectionValue | undefined;
  breach: (n: number) => Breach | null;
  onReject: (n: number) => void;
  /** What setting this number has changed besides it, in words. */
  also: string[];
  why: (b: Explanation | "selected-other" | undefined) => string;
  number: (n: number) => string;
};

/**
 * A number. At rest it reads as the boards write a measure, grouped and with its unit ("4.000 mm"); while someone
 * types in it, it holds the bare digits. Under it, the range the other choices leave it. A number inside the range
 * counts as it is typed; one outside it only once the field is left, with the limit and a way to take it (board G27).
 * The slider under the field goes over the same range: a quick way to a measure, the field for the exact one.
 */
function NumberField({ def, state, typed, onChange, breach, onReject, also, why, number }: FieldProps) {
  const t = useTranslations("Configure");
  // What is being typed, as typed (null at rest): a half-typed number is never thrown away.
  const [draft, setDraft] = useState<string | null>(null);
  const label = def.label ?? def.id;
  const written = (n: number) => `${number(n)}${def.type === "quantity" ? ` ${def.unit}` : ""}`;
  const source =
    typed === undefined && state.source && state.source !== "user"
      ? t(state.source === "default" ? "proposed" : state.source)
      : null;
  const r = state.range;
  const limit = r?.maxBecause ?? r?.minBecause;
  const range = r ? { min: number(r.min), max: written(r.max) } : { min: "", max: "" };
  const wrong = typeof typed === "number" ? breach(typed) : null;
  const read = (text: string) => {
    const raw = text.trim().replace(",", ".");
    return raw === "" ? undefined : Number(raw);
  };
  // Where the thumb is while it is dragged: it follows the hand, the price and the drawing come as they are ready.
  const [slid, setSlid] = useState<number | null>(null);
  const [, startSlide] = useTransition();
  const whole = def.type === "integer" || (def.type === "quantity" && def.integer === true);
  const at = slid ?? typed ?? state.value;
  const leave = () => {
    const n = draft === null ? undefined : read(draft);
    if (n !== undefined && Number.isFinite(n) && breach(n)) onReject(n);
    setDraft(null);
  };
  return (
    <Field data-invalid={wrong ? true : undefined}>
      <FieldLabel htmlFor={def.id}>
        {label} {source ? <Badge variant="outline">{source}</Badge> : null}
      </FieldLabel>
      <Input
        id={def.id}
        type="text"
        inputMode="decimal"
        autoComplete="off"
        aria-invalid={wrong ? true : undefined}
        aria-describedby={`${def.id}-hint`}
        // A proposed measure reads as a chosen one does ("4.000 mm"), only greyed.
        placeholder={typeof state.value === "number" ? written(state.value) : undefined}
        value={slid !== null ? written(slid) : (draft ?? (typeof typed === "number" ? written(typed) : ""))}
        onFocus={(e) => {
          // The digits replace the written measure at once, then are selected: typing replaces the old number.
          flushSync(() => setDraft(typeof typed === "number" ? String(typed) : ""));
          e.target.select();
        }}
        onBlur={leave}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur();
        }}
        onChange={(e) => {
          setDraft(e.target.value);
          const n = read(e.target.value);
          if (n === undefined) onChange(undefined);
          else if (Number.isFinite(n) && !breach(n)) onChange(n);
        }}
      />
      {r && Number.isFinite(r.min) && Number.isFinite(r.max) && r.max > r.min ? (
        <Slider
          aria-label={label}
          min={r.min}
          max={r.max}
          step={slideStep(r.min, r.max, whole)}
          value={typeof at === "number" ? Math.min(Math.max(at, r.min), r.max) : r.min}
          onValueChange={(n) => {
            setSlid(n);
            startSlide(() => onChange(n));
          }}
          onValueCommit={(n) => {
            setSlid(null);
            onChange(n);
          }}
        />
      ) : null}
      {wrong ? (
        <>
          <FieldDescription id={`${def.id}-hint`} size="hint" tone="destructive" role="alert">
            {wrong.kind === "whole"
              ? t("wholeNumber")
              : t(wrong.kind === "max" ? "overMax" : "underMin", { limit: written(wrong.limit) })}
            {wrong.kind !== "whole" && wrong.because ? ` ${why(wrong.because)}` : ""}
          </FieldDescription>
          {wrong.kind === "whole" ? null : (
            <Button variant="outline" className="self-start" onClick={() => onChange(wrong.limit)}>
              {t("useLimit", { limit: written(wrong.limit) })}
            </Button>
          )}
        </>
      ) : r ? (
        <FieldDescription id={`${def.id}-hint`} size="hint">
          <span className="max-md:hidden">{t("rangeHint", range)}</span>
          <span className="md:hidden">{t("rangeHintShort", range)}</span>
          {limit ? ` · ${t("limitedBy", { message: why(limit) })}` : ""}
        </FieldDescription>
      ) : null}
      <span role="status" className="empty:hidden">
        {also.length > 0 && !wrong ? <AlsoChanges fields={also} /> : null}
      </span>
    </Field>
  );
}

/** What else changes with a choice, by name (board G27): the same words under an option and under a measure. */
function AlsoChanges({ fields }: { fields: string[] }) {
  const t = useTranslations("Configure");
  return (
    <span className="flex items-center gap-1.5 text-caption text-warning">
      <Icon name="triangle-alert" />
      {t("alsoChanges", { fields: fields.join(", ") })}
    </span>
  );
}

function AttributeField(
  props: FieldProps & {
    delta: (option: string) => string | null;
    /** What an option would change besides itself, by name; null when it can't be taken at all. */
    preview: (option: string) => { alsoChanges: string[] } | null;
  },
) {
  const { def, state, selected, onChange, why, delta, preview } = props;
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
        <FieldLegend size="field">
          {label} {source ? <Badge variant="outline">{source}</Badge> : null}
        </FieldLegend>
        {hasSwatches(def) ? (
          <SwatchOptions
            def={def}
            state={state}
            selected={selected}
            onChange={onChange}
            delta={delta}
            alsoChanges={(id) => preview(id)?.alsoChanges ?? []}
            unavailable={(id) => <Why reason={why(state.options?.find((o) => o.id === id)?.because)} />}
          />
        ) : (
          <RadioGroup value={value} onValueChange={(v) => onChange(v as string)} variant="option-rows">
            {def.options.map((o) => {
              const opt = state.options?.find((x) => x.id === o.id);
              const also = value === o.id ? [] : (preview(o.id)?.alsoChanges ?? []);
              const allowed = (opt?.allowed ?? true) || also.length > 0;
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
                  <span className="flex items-start gap-3">
                    <RadioGroupItem
                      variant="check"
                      value={o.id}
                      disabled={!allowed && value !== o.id}
                      className="mt-0.5"
                    />
                    <span className="flex min-w-0 flex-1 flex-col items-start gap-1">
                      <span className="font-medium">{o.label ?? o.id}</span>
                      {o.description ? (
                        <span className="text-caption text-muted-foreground">{o.description}</span>
                      ) : null}
                      {also.length > 0 ? <AlsoChanges fields={also} /> : null}
                      {allowed ? null : <Why reason={why(opt?.because)} />}
                    </span>
                    {allowed ? (
                      cost ? (
                        <span className="font-mono text-label text-muted-foreground tabular-nums">{cost}</span>
                      ) : null
                    ) : (
                      <Icon name="lock" />
                    )}
                  </span>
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
        <FieldLegend size="field">{label}</FieldLegend>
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
      <Item variant="outline" size="sm">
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
