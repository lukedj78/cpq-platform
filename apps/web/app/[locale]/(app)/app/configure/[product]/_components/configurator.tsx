"use client";

import {
  type AttributeState,
  availableValues,
  buildScene,
  type ChoicePreview,
  compile,
  type DraftDocument,
  describeVisual,
  drawingOf,
  type Explanation,
  evaluate,
  explanationText,
  type OrgPriceList,
  offeredOptions,
  type PartLibrary,
  previewChoice,
  priceWithOrgList,
  type SceneSpec,
  type Selections,
  type SelectionValue,
  sectionOf,
} from "@cpq-platform/engine";
import { Badge } from "@cpq-platform/ui/components/badge";
import { Button } from "@cpq-platform/ui/components/button";
import { Card } from "@cpq-platform/ui/components/card";
import { Checkbox } from "@cpq-platform/ui/components/checkbox";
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
import { DrawingSheet } from "@cpq-platform/ui/components/drawing-sheet";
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
import { SectionPlan } from "@cpq-platform/ui/components/section-plan";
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
import { setAgentFact, startPageAgentBridge } from "@cpq-platform/ui/lib/agent-bridge";
import { cn } from "@cpq-platform/ui/lib/cn";
import { useLocale, useTranslations } from "next-intl";
import {
  type RefObject,
  startTransition,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
} from "react";
import { flushSync } from "react-dom";
import { FramePage } from "@/components/app/app-frame";
import { useEveTopic } from "@/components/app/eve-panel";
import { asked, takeBack } from "@/components/configure/asked";
import { changeRows } from "@/components/configure/change-rows";
import { keptRange } from "@/components/configure/limits";
import { MeasureSlider } from "@/components/configure/measure-slider";
import { SceneView } from "@/components/configure/scene-view";
import { clashes, shownValue, stepState, stepWords, useVisited, wayOn } from "@/components/configure/step-state";
import { hasSwatches, SwatchOptions } from "@/components/configure/swatch-options";
import { sameChoices, useLeaveWarning } from "@/components/configure/unsaved";
import { useRouter } from "@/i18n/navigation";
import { submitting } from "@/lib/form";
import { formatMinor, minorToDecimal } from "@/lib/model/money";
import { readNumber } from "@/lib/model/number";
import { priceLineLabel } from "@/lib/quote/price-line";
import { useShortcut } from "@/lib/use-shortcut";
import { saveConfigurationAction, saveConfigurationPictureAction } from "../../../configurations/actions";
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
  productId,
  productName,
  productCode,
  versionId,
  versionSha,
  versionNumber,
  document,
  orgPriceList,
  library = null,
  today,
  saved,
  customer,
  sells,
}: {
  /** The product, for eve's configuration assistant (F4.9): she proposes on its latest version. */
  productId?: string;
  productName: string;
  /** PB-300: the product's short name, the phone's title and the drawing's caption (board G2). */
  productCode: string;
  versionId: string;
  /** The published document's hash: the same configuration on it gives the same result. */
  versionSha: string;
  versionNumber: number;
  document: DraftDocument;
  /** The organization's price list on top of the product's price (ADR 0020), the one saving will apply. */
  orgPriceList: OrgPriceList | null;
  /** The pack's part library (ADR 0018): with one, the drawing is in 3D too (board G26). */
  library?: PartLibrary | null;
  today: string;
  saved?: SavedConfiguration;
  /** Who a new configuration is for (G7's «Nuovo preventivo»): saved with it, and priced with their list. */
  customer?: { id: string; name: string };
  /** Whether the person may save and quote; a modeler only tries the product. */
  sells: boolean;
}) {
  const t = useTranslations("Configure");
  const st = useTranslations("Studio");
  const locale = useLocale();
  const cm = useMemo(() => compile(document.model), [document]);
  const [selections, setSelections] = useState<Selections>(saved?.selections ?? {});
  // Measures typed past their limits: they stay in their field, marked, and never reach the engine. The price and
  // the drawing go on showing the last configuration that holds.
  const [rejected, setRejected] = useState<Record<string, number>>({});
  const [saving, setSaving] = useState<false | "save" | "quote">(false);
  const router = useRouter();
  const [quoting, startQuote] = useTransition();
  const [quoteError, setQuoteError] = useState<string | null>(null);
  // A quote is made from what is saved: unsaved changes are saved first.
  const dirty = saved ? !sameChoices(saved.selections, selections) : true;
  useLeaveWarning(sells && !sameChoices(saved?.selections ?? {}, selections));
  const run = useMemo(() => {
    const domain = availableValues(cm, selections);
    const evaluation = evaluate(cm, selections);
    const quote = priceWithOrgList(cm, document.priceLists, selections, { date: today }, orgPriceList);
    return { domain, evaluation, quote };
  }, [cm, document, selections, today, orgPriceList]);
  const { domain, evaluation, quote } = run;
  const { visited, pass } = useVisited(saved !== undefined);
  // A number's range comes from the other choices: with its own value in, it would shrink to that value.
  // So are an option's: with its own choice in, every other one, "off" for a switch included, would read "another one
  // is chosen", and what was switched on could never be switched off.
  const ranges = useMemo(() => {
    const out = new Map<string, Pick<AttributeState, "range" | "options">>();
    const stepOf = new Map(document.model.attributes.map((a) => [a.id, a.module ?? "_main"]));
    const settled = (id: string) => visited(stepOf.get(id) ?? "_main");
    for (const a of document.model.attributes) {
      const numeric = a.type === "integer" || a.type === "decimal" || a.type === "quantity";
      if (a.type === "string" || (!numeric && selections[a.id] === undefined)) continue;
      const { [a.id]: _own, ...others } = selections;
      const free = availableValues(cm, others).attributes.find((x) => x.id === a.id);
      // A measure stops where it would leave another choice empty (limits.ts).
      out.set(
        a.id,
        numeric ? { range: keptRange(cm, selections, domain, a.id, free?.range, settled) } : { options: free?.options },
      );
    }
    return out;
  }, [cm, document, selections, domain, visited]);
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
    const s = stateOf(id);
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

  const set = (id: string, v: SelectionValue | undefined) => {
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
  const stepErrors = shown
    .filter((s) => s.attrs.some((id) => wrong.includes(id) || clashes(evaluation, id)))
    .map((s) => s.id);
  // Where each step stands, from the engine's evaluation (step-state.ts): done, or visited with something missing.
  const standing = shown.map((s) => ({
    id: s.id,
    wrong: stepErrors.includes(s.id),
    ...stepState({
      asked: s.attrs.flatMap((id) => (asks(id) ? (defs.get(id) ?? []) : [])),
      visited: visited(s.id),
      evaluation,
      chosen: (id) => selections[id] !== undefined || decided(id) !== undefined,
    }),
  }));
  const others = standing.filter((s) => s.id !== current?.id && !s.wrong);
  const completed = others.filter((s) => s.state === "done").map((s) => s.id);
  const incomplete = others.filter((s) => s.state === "incomplete").map((s) => s.id);
  const way = wayOn(standing, index);
  const names = (attrs: Attr[]) => attrs.map((a) => a.label ?? a.id).join(", ");
  // What a step holds, in a few words, or what it still needs; "to choose" while it is still to come.
  const summary = (step: Step) => {
    if (stepErrors.includes(step.id)) return t("toFix");
    if (incomplete.includes(step.id))
      return t("stepMissing", { list: names(standing.find((s) => s.id === step.id)?.missing ?? []) });
    // Seen, or begun from elsewhere (a choice that moved one of its measures): then all it holds, not half of it.
    const seen = step === current || visited(step.id) || step.attrs.some((id) => selections[id] !== undefined);
    const attrs = step.attrs.flatMap((id) => {
      const def = defs.get(id);
      // A question with one answer says again what decided it (Fisso, Fissa): it isn't asked, nor told.
      return def && asks(id) ? [{ def, value: shownValue(states.get(id), selections[id], seen) }] : [];
    });
    // Gone past with nothing in it: nothing was wanted there, not something still to choose.
    return stepWords(attrs, number) || t(completed.includes(step.id) ? "nothingMore" : "toChoose");
  };
  const order = shown.map((s) => s.id);

  const signed = (d: bigint) => (d > 0n ? `+${money(d)}` : `−${money(-d)}`);
  // What choosing another option would change in the price, always with its sign; nothing when it can't be priced.
  const delta = (id: string, option: string) => {
    const preview = previews.get(`${id}:${option}`);
    if (!quote.ok || !preview) return null;
    const other = priceWithOrgList(cm, document.priceLists, preview.selections, { date: today }, orgPriceList);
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
  // Board G9 (F4.9): eve proposes values; the engine here says what they give on top of the choices made, and the
  // person applies them or not. Nothing reaches the configuration until they do.
  useEveTopic(
    productId
      ? {
          productId,
          code: productCode,
          revision: JSON.stringify(selections),
          configure: {
            selections,
            preview: (proposed) => {
              const next = { ...selections, ...proposed };
              const status = evaluate(cm, next).status;
              const priced = priceWithOrgList(cm, document.priceLists, next, { date: today }, orgPriceList);
              return {
                status,
                rows: Object.entries(proposed).map(([id, v]) => [label(id), valueText(id, v)] as [string, string]),
                price: status !== "invalid" && priced.ok ? formatMinor(priced.net, priced.currency, locale) : null,
                source: `${productCode} v${versionNumber}`,
              };
            },
            apply: (proposed) => setSelections((s) => ({ ...s, ...proposed })),
          },
        }
      : null,
  );
  // The last choice the person made, and on which step: the 3D comes close to what it is about (the screen for the
  // insect screen, the sill for the threshold), not to every piece of the step (Luca, 2026-12-22: every accessory
  // brought the handle close). Another step starts from the whole product.
  const [touched, setTouched] = useState<{ step: string | undefined; attr: string } | null>(null);
  /** An option picked: taken at once when nothing else has to give way, else shown first with all it changes. */
  const choose = (id: string, v: SelectionValue | undefined) => {
    setTouched({ step: current?.id, attr: id });
    const preview = typeof v === "string" ? previews.get(`${id}:${v}`) : undefined;
    if (!preview?.gaveWay.length) return set(id, v);
    const later = new Map(availableValues(cm, preview.selections).attributes.map((a) => [a.id, a]));
    const rows = changeRows(preview.changes, {
      asked: (x) => later.get(x)?.active !== false && !later.get(x)?.hidden,
      text: (c, side) => valueText(c.attr, c[side]),
      gone: t("noLongerNeeded"),
    });
    if (rows.length < 2) return setSelections(preview.selections);
    const after = priceWithOrgList(cm, document.priceLists, preview.selections, { date: today }, orgPriceList);
    const d = after.ok && quote.ok ? BigInt(after.net) - BigInt(quote.net) : 0n;
    setChange({
      title: t("changeTitle", { choice: valueText(id, v), count: rows.length - 1 }),
      because: preview.because ? why(preview.because) : "",
      rows: rows.map((r) => ({ ...r, label: label(r.id), mono: numeric(r.id) })),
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
    setChanging(false);
    // The dialog goes at once; what the change brings (the options, the price) comes right behind it.
    startTransition(() => {
      setSelections(change.selections);
      setRejected((x) => Object.fromEntries(Object.entries(x).filter(([id]) => !change.gaveWay.includes(id))));
    });
  };

  const valid = evaluation.status.startsWith("valid");
  const canQuote = quote.ok && valid && !quoting && wrong.length === 0;
  // The first measure to put right, by name: what the price and the drawing wait for.
  const fix = wrong[0] ? (defs.get(wrong[0])?.label ?? wrong[0]) : null;
  // ADR 0019: an agent may configure for the seller while this page is open; saving and quoting stay theirs
  // (data-agent-confirm below). It reads the price the seller sees, as a number and a currency, or why there is none.
  useEffect(() => startPageAgentBridge(), []);
  const net = quote.ok && wrong.length === 0 ? quote.net : null;
  const currency = quote.ok ? quote.currency : null;
  const noPrice = fix ? t("measurePastLimit", { field: fix }) : t("priceUnavailable");
  const priceLabel = t("listPriceShort");
  useEffect(() => {
    setAgentFact("price", {
      label: priceLabel,
      value:
        net !== null && currency
          ? { amount: minorToDecimal(net), currency, text: formatMinor(net, currency, locale), vatIncluded: false }
          : { amount: null, reason: noPrice },
    });
  }, [priceLabel, net, currency, locale, noPrice]);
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
  const fresh = useMemo(
    () => (library && !("error" in visual) ? buildScene(visual, library) : null),
    [visual, library],
  );
  // The 3D never goes away while the person configures. With choices that do not hold together (a width a type of
  // window does not allow) there is no scene to draw, and the whole box went, the panel jumping to the middle (Luca,
  // 2026-12-22, 780 mm with two sashes). In a room a scene with a piece still waiting for a value (the height that
  // «Soglia ribassata» made fall) would show it as a see-through ghost, and the window looks broken. In both cases the
  // 3D keeps the last whole scene, solid and with its materials, and the panel says what is missing or wrong.
  const [whole, setWhole] = useState<SceneSpec | null>(null);
  const complete = fresh !== null && !fresh.meshes.some((m) => m.pending);
  if (complete && whole !== fresh) setWhole(fresh);
  const scene = fresh === null || (!complete && fresh.view) ? (whole ?? fresh) : fresh;
  const [drawingView, setDrawingView] = useState<"3d" | "plan" | "elevation">("3d");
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
  // A plan says where the posts and the members stand, when the product has them (a pergola). Any other product drawn
  // in 3D has the architect's plan (F3.8.2): the scene cut at mid height and seen from above, in scale, with its
  // frame, sashes and glass and the arc each leaf sweeps, following every measure and choice (Luca, 2026-12-22: the
  // bare rectangle it had looked stuck).
  const section = useMemo(() => (scene ? sectionOf(scene) : null), [scene]);
  // The product's own drawing schema (F3.8) comes before any plan worked out from its parts.
  const technical = useMemo(() => drawingOf(cm, selections), [cm, selections]);
  const sheet = (kind: "plan" | "elevation") => {
    const view = technical?.views.find((v) => v.kind === kind);
    if (!view?.size) return null;
    return (
      <DrawingSheet
        label={t("drawingLabel", { product: productName })}
        size={view.size}
        shapes={view.shapes}
        dimensions={view.dimensions}
        measure={(n) => `${number(n)} mm`}
        caption={[t(kind).toLocaleUpperCase(locale), productCode, saved?.code].filter(Boolean).join(" · ")}
        note={view.notes.map((n) => `${n.label} ${n.count} × ${number(n.every)} mm`).join(" · ") || undefined}
        className={scene ? "min-h-0 flex-1" : "h-80"}
      />
    );
  };
  // Without a 3D to look at from the front, the elevation is the schema's own.
  const front = scene ? null : sheet("elevation");
  const plan =
    sheet("plan") ??
    (drawing && (drawing.posts.length > 0 || drawing.members > 0) ? (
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
    ) : section && scene ? (
      <SectionPlan
        label={t("drawingLabel", { product: productName })}
        bounds={section.bounds}
        shapes={section.shapes}
        swings={section.swings}
        slides={section.slides}
        seeThrough={Object.entries(scene.materials)
          .filter(([, m]) => (m.alpha ?? 1) < 0.5)
          .map(([k]) => k)}
        widthLabel={`${number(section.bounds.max[0] - section.bounds.min[0])} mm`}
        depth={section.depth}
        depthLabel={`${number(section.depth[1] - section.depth[0])} mm`}
        caption={[t("plan").toLocaleUpperCase(locale), productCode, saved?.code].filter(Boolean).join(" · ")}
        note={t("sectionNote", { height: `${number(section.height)} mm`, cut: `${number(section.cut)} mm` })}
        className="min-h-0 flex-1"
      />
    ) : null);

  const showing3d = scene !== null && (drawingView !== "plan" || !plan);
  // The elevation is the 3D straight from the front, without perspective: there is one wherever there is a 3D.
  const elevation = scene !== null && drawingView === "elevation";
  const onFront = front !== null && (drawingView === "elevation" || !plan);
  const drawingViews = (
    <SegmentedControl<string>
      aria-label={t("drawingView")}
      value={elevation || onFront ? "elevation" : showing3d ? "3d" : "plan"}
      onValueChange={(v) => setDrawingView(v === "plan" || v === "elevation" ? v : "3d")}
    >
      {scene ? <SegmentedControlItem value="3d">{t("view3d")}</SegmentedControlItem> : null}
      <SegmentedControlItem value="plan" disabled={!plan} title={plan ? undefined : t("soon")}>
        {t("plan")}
      </SegmentedControlItem>
      <SegmentedControlItem
        value="elevation"
        disabled={!scene && !front}
        title={scene || front ? undefined : t("soon")}
        className={scene ? "max-md:hidden" : undefined}
      >
        {t("elevation")}
      </SegmentedControlItem>
    </SegmentedControl>
  );
  // Board G26: the 3D view stands on its own, its controls over it; board G2: the 2D drawing in a card.
  const planCard =
    plan || front ? (
      <Card
        padding="drawing"
        gap="xs"
        className={cn(
          scene ? "md:h-full md:min-h-80" : "max-md:hidden",
          // Over the 3D, which stays loaded underneath: back to it there is nothing to load again (Luca, 2026-12-22).
          // Its size is the 3D's, the drawing fits in it (on a phone too, without covering the choices below).
          scene && !showing3d && "absolute inset-0 z-2 overflow-hidden md:inset-5 md:h-auto md:min-h-0",
        )}
      >
        {/* With a 3D the views' switch stands over the box, outside it (below); without, it is the card's own. */}
        <div className="flex items-center gap-2">
          {scene ? null : drawingViews}
          {/* On a phone the switch over the box leaves no room for the words beside it. */}
          <p
            className={cn(
              "h-9 flex-1 text-end font-mono text-mono-label leading-9 font-medium tracking-wide text-muted-foreground uppercase",
              scene && "max-md:invisible",
            )}
          >
            {t("drawing")}
          </p>
        </div>
        {onFront ? front : plan}
      </Card>
    ) : null;
  // The picture of the product the 3D takes when the configuration is saved, for the quote's PDF (F3.10.7).
  const picture = useRef<(() => Promise<string>) | null>(null);
  const drawingCard = scene ? (
    <>
      <SceneView
        spec={scene}
        label={t("view3dLabel", { product: productName })}
        notice={wrong[0] ? staleNotice(wrong[0]) : undefined}
        focus={showing3d && !elevation && touched && touched.step === current?.id ? [touched.attr] : undefined}
        elevation={elevation}
        fallback={plan}
        snapshotRef={picture}
        className="md:h-full md:min-h-80"
      />
      {showing3d ? null : planCard}
    </>
  ) : (
    planCard
  );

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

  const panel = useRef<HTMLDivElement>(null);
  const go = (to: number) => {
    const next = shown[to];
    if (!next) return;
    pass(order, index, to);
    setStepId(next.id);
    // A step opens from its top: the choices' own scroll on a computer, the page's on a phone.
    panel.current?.scrollTo({ top: 0 });
    window.scrollTo({ top: 0 });
  };
  // On a phone the header's arrow goes back one step, and out only from the first: the steps have no other way back
  // there, and leaving lost every choice. Always the same function, so the header isn't set again on every choice.
  const goBack = useRef(() => {});
  goBack.current = () => go(index - 1);
  const stepBack = useCallback(() => goBack.current(), []);

  const next = shown[index + 1];
  // Board C31's keys.
  useShortcut("ArrowRight", () => go(index + 1), { enabled: next !== undefined && !way.stuck });
  useShortcut("ArrowLeft", () => go(index - 1), { enabled: index > 0 });
  useShortcut("mod+s", () => setSaving("save"), { enabled: sells && wrong.length === 0 });
  const [detail, setDetail] = useState(false);
  // One panel at a time on a phone: the drawer closes before the dialog it leads to.
  const fromDrawer = (then: () => void) => {
    setDetail(false);
    then();
  };
  // The price, line by line, as the engine gives it, each with its working in words, the same as the quote's PDF.
  const inWords = useTranslations("QuotePdf");
  const words = { pieces: inWords("pieces"), surcharge: inWords("surcharge"), discount: inWords("discount") };
  const lines = (className: string) =>
    quote.ok ? (
      <dl className={className}>
        {quote.lines.map((l) => (
          <div key={l.id} className="flex gap-2.5 text-label">
            <dt className="flex-1 text-muted-foreground">{priceLineLabel(l, locale, words)}</dt>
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

  // What the step still needs before the way on opens, beside the button it holds.
  const hold = next && way.missing.length ? t("missingToGoOn", { list: names(way.missing) }) : null;
  const notes = (
    <>
      {evaluation.missing.length && !hold ? (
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
        onBack={index > 0 ? stepBack : undefined}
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
        defaultName={saved?.name ?? customer?.name ?? productName}
        customerId={customer?.id}
        onSaved={saving === "quote" ? quoteSaved : undefined}
        picture={picture}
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
          incomplete={incomplete}
          labels={{ completed: t("stepDone"), error: t("toFix"), incomplete: t("stepIncomplete") }}
          value={current?.id}
          onValueChange={(v) => go(order.indexOf(v))}
        >
          <StepperList>
            {shown.map((s) => (
              <StepperItem key={s.id} value={s.id} disabled={way.closed.includes(s.id)}>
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
          <div className={cn("relative min-w-0 md:overflow-y-auto md:p-5", scene ? undefined : "max-md:hidden")}>
            {drawingCard}
            {/* One switch for 3D, plan and elevation, over the box's top left corner whichever is shown: switching
                view it stays where it was, not carried by the box that comes in (Luca, 2026-12-22). */}
            {scene ? <div className="absolute start-3 top-3 z-3 md:start-8 md:top-8">{drawingViews}</div> : null}
          </div>
        ) : null}

        <section
          aria-label={t("choices")}
          className={cn(
            "flex min-h-0 min-w-0 flex-col",
            drawingCard ? "md:border-s md:border-border" : "md:mx-auto md:w-full md:max-w-160 md:flex-1",
          )}
        >
          <div ref={panel} className="flex flex-1 flex-col gap-4 md:overflow-y-auto md:p-5">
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
          <div className="flex flex-none items-center justify-between gap-2 px-5 pt-3 pb-5 max-md:hidden">
            {index > 0 ? (
              <Button variant="outline" onClick={() => go(index - 1)}>
                <Icon name="chevron-left" />
                {t("back")}
              </Button>
            ) : null}
            {hold ? <p className="min-w-0 flex-1 text-end text-caption text-warning">{hold}</p> : null}
            {next ? (
              <Button className="ms-auto" disabled={way.stuck} onClick={() => go(index + 1)}>
                {t("nextTo", { step: next.label })}
              </Button>
            ) : null}
          </div>
        </section>
      </div>

      {/* The price as it stands, always in view: its lines in a drawer that comes up from the bottom. */}
      <aside aria-label={t("priceBar")} className="flex-none border-t border-border bg-background max-md:hidden">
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
              <Button variant="link-plain" aria-haspopup="dialog" onClick={() => setDetail(true)}>
                {t("showDetail")}
                <Icon name="chevron-up" />
              </Button>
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
          {sells ? (
            <span className="ms-auto flex flex-none gap-3.5">
              <Button
                variant="outline"
                disabled={wrong.length > 0}
                onClick={() => setSaving("save")}
                data-agent-confirm={t("agentSave")}
              >
                <Icon name="save" />
                {t("saveConfiguration")}
              </Button>
              <Button
                variant={next ? "outline" : "default"}
                disabled={!canQuote}
                onClick={addToQuote}
                data-agent-confirm={t("agentQuote")}
              >
                <Icon name="receipt" />
                {quoting ? t("quoting") : t("addToQuote")}
              </Button>
            </span>
          ) : null}
        </div>
      </aside>

      {/* The phone's bar: the price as it stands, its lines in the same drawer, and the way on. */}
      <div className="sticky bottom-0 mt-auto flex items-center gap-3 border-t border-border bg-background px-4 pt-3 pb-7 md:hidden">
        <span className="flex min-w-0 flex-1 flex-col items-start">
          <span className={cn("font-mono text-subheading font-medium tabular-nums", fix && "text-subtle-foreground")}>
            {quote.ok ? money(quote.net) : "—"}
          </span>
          {fix ? (
            <span className="text-caption text-destructive">{t("toFixField", { field: fix })}</span>
          ) : hold ? (
            <span className="text-caption text-warning">{hold}</span>
          ) : quote.ok ? (
            <Button variant="link" size="inline" onClick={() => setDetail(true)}>
              {t("showDetail")}
              <Icon name="chevron-up" />
            </Button>
          ) : (
            <span className="text-caption text-muted-foreground">{st(`statuses.${evaluation.status}`)}</span>
          )}
        </span>
        {next ? (
          <Button size="bar-end" disabled={way.stuck} onClick={() => go(index + 1)}>
            {t("next")}
          </Button>
        ) : sells ? (
          <Button size="bar-end" disabled={!canQuote} onClick={addToQuote} data-agent-confirm={t("agentQuote")}>
            {t("addToQuote")}
          </Button>
        ) : null}
      </div>
      <Drawer open={detail && quote.ok} onOpenChange={setDetail}>
        <DrawerContent padding="panel">
          <DrawerHeader closeLabel={t("changeClose")}>
            <DrawerTitle size="panel">{t("priceDetail")}</DrawerTitle>
          </DrawerHeader>
          <div className="flex flex-col gap-4 max-md:gap-3.5 max-md:px-4 max-md:pb-3">
            {lines("flex flex-col *:border-b *:border-border-muted *:py-2")}
            <p className="flex items-baseline gap-2">
              <span className="flex-1 text-label text-muted-foreground">{t("listPriceShort")}</span>
              <span className="font-mono text-figure font-medium tabular-nums">{quote.ok ? money(quote.net) : ""}</span>
            </p>
            {engineStamp}
          </div>
          {sells ? (
            <DrawerFooter>
              <Button
                size="bar"
                disabled={!canQuote}
                onClick={() => fromDrawer(addToQuote)}
                data-agent-confirm={t("agentQuote")}
              >
                <Icon name="receipt" />
                {t("addToQuote")}
              </Button>
              <Button
                size="bar"
                variant="outline"
                disabled={wrong.length > 0}
                onClick={() => fromDrawer(() => setSaving("save"))}
                data-agent-confirm={t("agentSave")}
              >
                <Icon name="save" />
                {t("saveConfiguration")}
              </Button>
            </DrawerFooter>
          ) : null}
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

/** Takes the picture of the product and keeps it with the saved configuration; anything that goes wrong is let go. */
async function keepPicture(id: string, take: (() => Promise<string>) | null) {
  if (!take) return;
  try {
    await saveConfigurationPictureAction({ configurationId: id, png: await take() });
  } catch {
    // The quote's PDF prints without the picture.
  }
}

function SaveDialog({
  open,
  onOpenChange,
  versionId,
  saved,
  selections,
  defaultName,
  customerId,
  onSaved,
  picture,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  versionId: string;
  saved: SavedConfiguration | undefined;
  selections: Selections;
  defaultName: string;
  customerId?: string;
  /** Saved on the way to a quote: what to do with the configuration once it is saved. */
  onSaved?: (id: string) => void;
  /** Takes the picture of the product in 3D, while it is drawn: kept with the configuration for the quote's PDF. */
  picture: RefObject<(() => Promise<string>) | null>;
}) {
  const t = useTranslations("Configure");
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function save(formData: FormData) {
    const name = String(formData.get("name") ?? "");
    setError(null);
    start(async () => {
      const r = await saveConfigurationAction({
        versionId,
        configurationId: saved?.id,
        customerId,
        name,
        selections,
      });
      if (!r.ok) return setError(r.code === "invalid" ? t("saveInvalid") : t("saveError"));
      // Before the quote is made from it: its PDF shows the product as it was saved. A picture that can't be taken
      // or kept leaves the PDF without one, never the configuration unsaved.
      await keepPicture(r.id, picture.current);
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
      <form onSubmit={submitting(save)} className="pb-4" data-agent-confirm={t("agentSave")}>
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
  why: (b: Explanation | "selected-other" | undefined) => string;
  number: (n: number) => string;
};

/**
 * A number. At rest it reads as the boards write a measure, grouped and with its unit ("4.000 mm"); while someone
 * types in it, it holds the bare digits. Under it, the range the other choices leave it. A number inside the range
 * counts as it is typed; one outside it only once the field is left, with the limit and a way to take it (board G27).
 * The slider under the field goes over the same range.
 */
function NumberField({ def, state, typed, onChange, breach, onReject, why, number }: FieldProps) {
  const t = useTranslations("Configure");
  // What is being typed, as typed (null at rest): a half-typed number is never thrown away.
  const [draft, setDraft] = useState<string | null>(null);
  const before = useRef<SelectionValue | undefined>(undefined);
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
  const locale = useLocale();
  const read = (text: string) => readNumber(text, locale);
  // Where the slider's thumb is while it is dragged.
  const [slid, setSlid] = useState<number | null>(null);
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
        // Named by the attribute alone, without the "proposed" badge of its label (ADR 0019).
        aria-label={label}
        type="text"
        inputMode="decimal"
        autoComplete="off"
        aria-invalid={wrong ? true : undefined}
        aria-describedby={`${def.id}-hint`}
        // A proposed measure reads as a chosen one does ("4.000 mm"), only greyed.
        placeholder={typeof state.value === "number" ? written(state.value) : undefined}
        value={slid !== null ? written(slid) : (draft ?? (typeof typed === "number" ? written(typed) : ""))}
        onFocus={(e) => {
          before.current = wrong ? undefined : typed;
          // The digits replace the written measure at once, then are selected: typing replaces the old number.
          flushSync(() => setDraft(typeof typed === "number" ? String(typed) : ""));
          e.target.select();
        }}
        onBlur={leave}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur();
        }}
        onChange={(e) => {
          const n = read(e.target.value);
          // Set whole, not typed (an agent, ADR 0019): there is no leaving the field to wait for.
          const whole = document.activeElement !== e.target;
          if (!whole) setDraft(e.target.value);
          if (whole && n !== undefined && Number.isFinite(n) && breach(n)) onReject(n);
          else if (n === undefined) onChange(undefined);
          else if (Number.isFinite(n) && !breach(n)) onChange(n);
          // What is typed on the way to a number (1, 10, 100 of 1000) is nobody's choice: turned down, it leaves the
          // measure, and its price, as they were.
          else if (Number.isFinite(n)) onChange(before.current);
        }}
      />
      <MeasureSlider def={def} range={r} value={slid ?? typed ?? state.value} onSlide={setSlid} onChange={onChange} />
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
    </Field>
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
          // Named by the attribute alone, and each option by its own words: a screen reader or an agent (ADR 0019) picks
          // "Due ante", not the whole card. The rest of the card describes it.
          <RadioGroup
            aria-label={label}
            value={value}
            onValueChange={(v) => onChange(v as string)}
            variant="option-rows"
          >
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
                  onClick={(e) => {
                    if (value !== o.id) return;
                    if (allowed && selected === undefined) onChange(o.id);
                    else takeBack(e, def, () => onChange(undefined));
                  }}
                >
                  <span className="flex items-start gap-3">
                    <RadioGroupItem
                      variant="check"
                      value={o.id}
                      disabled={!allowed && value !== o.id}
                      className="mt-0.5"
                      aria-label={o.label ?? o.id}
                      aria-describedby={`${def.id}-${o.id}-desc ${def.id}-${o.id}-cost`}
                    />
                    <span className="flex min-w-0 flex-1 flex-col items-start gap-1">
                      <span className="font-medium">{o.label ?? o.id}</span>
                      <span id={`${def.id}-${o.id}-desc`} className="flex flex-col items-start gap-1 empty:hidden">
                        {o.description ? (
                          <span className="text-caption text-muted-foreground">{o.description}</span>
                        ) : null}
                        {also.length > 0 ? (
                          <span className="flex items-center gap-1.5 text-caption text-warning">
                            <Icon name="triangle-alert" />
                            {t("alsoChanges", { fields: also.join(", ") })}
                          </span>
                        ) : null}
                      </span>
                      {allowed ? null : <Why reason={why(opt?.because)} />}
                    </span>
                    {allowed ? (
                      cost ? (
                        <span
                          id={`${def.id}-${o.id}-cost`}
                          className="font-mono text-label text-muted-foreground tabular-nums"
                        >
                          {cost}
                        </span>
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
