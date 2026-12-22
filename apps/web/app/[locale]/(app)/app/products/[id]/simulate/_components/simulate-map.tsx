"use client";

import {
  type DraftDocument,
  explanationText,
  randomWalk,
  type Selections,
  SelectionsSchema,
  type SelectionValue,
  textIn,
} from "@cpq-platform/engine";
import { Alert, AlertDescription, AlertTitle } from "@cpq-platform/ui/components/alert";
import { Badge } from "@cpq-platform/ui/components/badge";
import { Button, buttonClass } from "@cpq-platform/ui/components/button";
import { DescriptionItem, DescriptionList } from "@cpq-platform/ui/components/description-list";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle } from "@cpq-platform/ui/components/empty";
import {
  Flow,
  type FlowEdgeItem,
  FlowLegend,
  FlowNode,
  type FlowNodeItem,
  FlowNodeRow,
  FlowPanel,
} from "@cpq-platform/ui/components/flow";
import { Icon } from "@cpq-platform/ui/components/icon";
import { Item, ItemActions, ItemContent, ItemDescription, ItemTitle } from "@cpq-platform/ui/components/item";
import { useSidebar } from "@cpq-platform/ui/components/sidebar";
import { useIsMobile } from "@cpq-platform/ui/hooks/use-mobile";
import { ShuffleIcon, TestTube01Icon } from "@hugeicons/core-free-icons";
import { useLocale, useTranslations } from "next-intl";
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { FramePage } from "@/components/app/app-frame";
import { Link } from "@/i18n/navigation";
import { type ElementRef, edgesAround, keyOf, modelGraph, NODE, nodeKeyOf, sameElement } from "@/lib/model/graph";
import { formatMinor } from "@/lib/model/money";
import { saveTestCaseAction } from "../../../actions";
import { GraphViews } from "../../_components/graph-views";
import { kindIcon, kindTone } from "../../editor/_components/element-node";
import { useModelWords } from "../../editor/_components/use-model-words";
import { type Exclusion, useSimulation } from "./use-simulation";
import { ValuesForm } from "./values-form";

type Props = {
  productId: string;
  code: string;
  /** The draft's number across the workspace. */
  number: number;
  document: DraftDocument;
  canEdit: boolean;
  /** Whether there is a published version to compare the draft with. */
  compare: boolean;
  /** ISO date the prices are read at. */
  today: string;
};

const RESULT = "result";
const badge = {
  valid: "success",
  validWithWarnings: "warning",
  incomplete: "neutral",
  invalid: "destructive",
} as const;

/** Wireframe D42: what a configuration sets off in the model. A model with errors has nothing to simulate yet. */
export function SimulateMap({ broken, ...props }: Props & { broken: boolean }) {
  const t = useTranslations("SimulateMap");
  const ts = useTranslations("Studio");
  const editor = `/app/products/${props.productId}/editor`;
  return (
    <>
      <FramePage
        crumb={[{ label: props.code, href: `/app/products/${props.productId}` }, t("crumb")]}
        title={t("crumb")}
        detail={`${props.code} · ${ts("draftBadge", { number: props.number }).toLowerCase()}`}
        back={editor}
        wide
      />
      {broken || props.document.model.attributes.length === 0 ? (
        <Empty className="h-full">
          <EmptyHeader>
            <EmptyTitle>{t("broken")}</EmptyTitle>
            <EmptyDescription>{t("brokenText")}</EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Link href={editor} className={buttonClass({ variant: "outline" })}>
              {t("openEditor")}
            </Link>
          </EmptyContent>
        </Empty>
      ) : (
        <Simulator {...props} />
      )}
    </>
  );
}

function Simulator({ productId, number, document: draft, canEdit, compare, today }: Props) {
  const t = useTranslations("SimulateMap");
  const tm = useTranslations("Map");
  const ts = useTranslations("Studio");
  const locale = useLocale();
  const phone = useIsMobile();
  const model = draft.model;
  const words = useModelWords(model);
  const graph = useMemo(
    // A formula has a row for its value.
    () => modelGraph(model, undefined, (kind) => (kind === "formula" ? 1 : undefined)),
    [model],
  );
  const [selections, setSelections] = useState<Selections>({});
  const [chosen, setChosen] = useState<ElementRef | null>(null);
  const [focus, setFocus] = useState<{ node: string } | null>(null);
  const [saved, setSaved] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();
  const run = useSimulation(draft, selections, today);
  const { states, evaluation, quote, logic, excluded, ms } = run;

  // The configuration is in the address (`?s=`), to be opened again or sent to a colleague.
  useEffect(() => {
    try {
      const read = SelectionsSchema.safeParse(JSON.parse(new URLSearchParams(window.location.search).get("s") ?? "{}"));
      const known = new Set(model.attributes.map((a) => a.id));
      if (read.success)
        setSelections(Object.fromEntries(Object.entries(read.data).filter(([id]) => known.has(id))) as Selections);
    } catch {
      // An address cut short starts from nothing chosen.
    }
  }, [model]);
  const choose = (next: Selections) => {
    setSelections(next);
    setSaved(null);
    const url = new URL(window.location.href);
    if (Object.keys(next).length) url.searchParams.set("s", JSON.stringify(next));
    else url.searchParams.delete("s");
    window.history.replaceState(null, "", url);
  };
  const set = (id: string, value: SelectionValue | undefined) => {
    const { [id]: _was, ...rest } = selections;
    choose(value === undefined ? rest : { ...rest, [id]: value });
  };
  const random = () => {
    const walk = randomWalk(run.cm, Math.floor(Math.random() * 2 ** 31));
    // A dead end is not a configuration: the last step the engine still accepted is.
    choose(walk.steps.filter((s) => s.consistent).at(-1)?.selections ?? {});
  };
  const save = () =>
    startTransition(async () => {
      const r = await saveTestCaseAction(productId, {
        name: t("testName", { status: t(`status.${evaluation.status}`) }),
        selections,
        expectation: { status: evaluation.status, ...(quote.ok ? { gross: quote.gross } : {}) },
      });
      setSaved(
        r.ok ? { ok: true, text: t("testSaved") } : { ok: false, text: t("testFailed", { message: r.message }) },
      );
    });

  const say = useCallback(
    (attribute: string, value: SelectionValue): string =>
      Array.isArray(value)
        ? value.map((v) => words.option(attribute, v)).join(", ")
        : typeof value === "number"
          ? new Intl.NumberFormat(locale, { maximumFractionDigits: 6, useGrouping: "always" }).format(value)
          : words.option(attribute, value),
    [words, locale],
  );
  const total = quote.ok ? formatMinor(quote.gross, quote.currency, locale) : null;
  const byElement = useMemo(() => {
    const m = new Map<string, Exclusion[]>();
    for (const x of excluded) {
      const key = `${x.because.kind}:${x.because.id}`;
      m.set(key, [...(m.get(key) ?? []), x]);
    }
    return m;
  }, [excluded]);
  const failed = useMemo(() => new Set(evaluation.violations.map((v) => `${v.kind}:${v.id}`)), [evaluation]);

  /** What an element does in this configuration, in a word and a colour. */
  const outcome = useCallback(
    (key: string) => {
      const state = failed.has(key) ? "violated" : logic.get(key);
      const outs = byElement.get(key)?.length ?? 0;
      if (state === "violated")
        return { state, tone: "error", variant: "destructive", text: t("state.violated") } as const;
      if (state === "fired") return { state, tone: "success", variant: "success", text: t("state.fired") } as const;
      if (outs) return { state, tone: "warning", variant: "warning", text: t("excludes", { count: outs }) } as const;
      if (state === "holds") return { state, tone: "success", variant: "success", text: t("state.holds") } as const;
      return { state, tone: undefined, variant: "neutral", text: t(`state.${state ?? "open"}`) } as const;
    },
    [failed, logic, byElement, t],
  );

  const { nodes, edges } = useMemo(() => {
    const around = chosen ? edgesAround(graph, chosen) : [];
    const lit = new Set(around.map((e) => e.id));
    const home = chosen ? nodeKeyOf(graph, chosen) : undefined;
    const near = new Set([home, ...around.flatMap((e) => [nodeKeyOf(graph, e.source), nodeKeyOf(graph, e.target)])]);
    const pick = (ref: ElementRef) => setChosen((now) => (sameElement(now, ref) ? null : ref));
    const items: FlowNodeItem[] = graph.nodes.map((n) => {
      const ref: ElementRef = { kind: n.kind, id: n.id };
      const does = n.kind === "rule" || n.kind === "constraint" ? outcome(n.key) : null;
      const formula = n.kind === "formula" ? evaluation.formulas[n.id] : undefined;
      const off = n.attributes.length > 0 && n.attributes.every((a) => states.get(a.id)?.active === false);
      const quiet = off || does?.state === "idle" || does?.state === "off";
      return {
        id: n.key,
        x: n.x,
        y: n.y,
        width: NODE.width,
        height: n.height,
        marked: n.key === home,
        children: (
          <FlowNode
            icon={kindIcon[n.kind]}
            tone={kindTone[n.kind]}
            kind={n.kind === "module" ? tm("kind.module") : `${tm(`kind.${n.kind}`)} · ${n.id}`}
            title={words.title(ref)}
            lines={does ? 2 : 1}
            state={does?.tone}
            status={
              does ? (
                <Badge variant={does.variant}>{does.text}</Badge>
              ) : off ? (
                <Badge variant="neutral">{t("state.off")}</Badge>
              ) : null
            }
            selected={sameElement(chosen, ref)}
            dim={chosen ? !near.has(n.key) : quiet}
            onSelect={() => pick(ref)}
          >
            {n.attributes.map((a) => {
              const own: ElementRef = { kind: "attribute", id: a.id };
              const value = states.get(a.id)?.value;
              return (
                <FlowNodeRow
                  key={a.id}
                  id={a.id}
                  label={a.label ?? a.id}
                  selected={sameElement(chosen, own)}
                  onSelect={() => pick(own)}
                >
                  {value === undefined
                    ? "—"
                    : `${say(a.id, value)}${a.type === "quantity" && typeof value === "number" ? ` ${a.unit}` : ""}`}
                </FlowNodeRow>
              );
            })}
            {does ? (
              <FlowNodeRow label={tm(n.kind === "rule" ? "priority" : "effect")}>
                {n.kind === "rule"
                  ? model.rules.find((r) => r.id === n.id)?.priority
                  : tm(`severity.${model.constraints.find((c) => c.id === n.id)?.severity ?? "hard"}`)}
              </FlowNodeRow>
            ) : null}
            {n.kind === "formula" ? (
              <FlowNodeRow label={tm("values")}>
                {formula === undefined
                  ? "—"
                  : typeof formula === "number"
                    ? say(n.id, formula)
                    : `${say(n.id, formula.min)}–${say(n.id, formula.max)}`}
              </FlowNodeRow>
            ) : null}
          </FlowNode>
        ),
      };
    });
    const right = Math.max(...graph.nodes.map((n) => n.x));
    items.push({
      id: RESULT,
      x: right + NODE.width + NODE.gapX,
      y: 0,
      width: NODE.width,
      height: NODE.nameHeader + NODE.row,
      children: (
        <FlowNode
          icon="receipt"
          tone="success"
          kind={t("result")}
          title={t("price")}
          lines={1}
          state={evaluation.status === "valid" ? "success" : evaluation.status === "invalid" ? "error" : "warning"}
          status={<Badge variant={badge[evaluation.status]}>{t(`status.${evaluation.status}`)}</Badge>}
        >
          <FlowNodeRow label={t("total")}>{total ?? "—"}</FlowNodeRow>
        </FlowNode>
      ),
    });
    const place = (ref: ElementRef) => ({
      node: nodeKeyOf(graph, ref) ?? "",
      row: ref.kind === "attribute" ? ref.id : undefined,
    });
    const lines: FlowEdgeItem[] = graph.edges.map((e) => {
      const logicEnd = e.kind === "changes" ? e.source : e.target;
      const does = logicEnd.kind === "formula" ? null : outcome(keyOf(logicEnd));
      const state =
        does === null
          ? "default"
          : does.tone === "success"
            ? does.state === "fired"
              ? "active"
              : "success"
            : (does.tone ?? "dim");
      return {
        id: e.id,
        from: place(e.source),
        to: place(e.target),
        direction: e.kind === "changes" ? "back" : "forward",
        route: graph.routes?.get(e.id),
        dashed: e.kind === "changes",
        state: chosen && !lit.has(e.id) ? "dim" : state,
      };
    });
    // What fired or holds leads to the result. On a large model it is most of it: the result stands on its own.
    for (const n of graph.routes ? [] : graph.nodes) {
      if (n.kind !== "rule" && n.kind !== "constraint") continue;
      const does = outcome(n.key);
      if (does.tone === "success")
        lines.push({
          id: `${n.key}>${RESULT}`,
          from: { node: n.key },
          to: { node: RESULT },
          state: chosen && n.key !== home ? "dim" : does.state === "fired" ? "active" : "success",
        });
    }
    return { nodes: items, edges: lines };
  }, [graph, chosen, outcome, evaluation, states, words, say, model, total, t, tm]);

  // The map takes the room of the app's menu, and gives it back.
  const { open: menuOpen, setOpen: setMenu } = useSidebar();
  const menuWas = useRef(menuOpen);
  useEffect(() => {
    const was = menuWas.current;
    setMenu(false);
    return () => {
      setMenu(was);
    };
  }, [setMenu]);

  const show = (ref: ElementRef) => {
    setChosen(ref);
    const node = nodeKeyOf(graph, ref);
    if (node) setFocus({ node });
  };
  const values = (list: Exclusion[]) =>
    list.map((x) => `${words.name(x.attribute)} = ${words.option(x.attribute, x.value)}`).join(", ");
  /** What had an effect, in the model's order: what broke, what excluded, what fired. */
  const reasons = [
    ...model.rules.map((r) => ({ ref: { kind: "rule", id: r.id } as ElementRef, message: textIn(r.message, locale) })),
    ...model.constraints.map((c) => ({
      ref: { kind: "constraint", id: c.id } as ElementRef,
      message: textIn(c.message, locale),
    })),
  ].flatMap((x) => {
    const key = keyOf(x.ref);
    const does = outcome(key);
    const outs = byElement.get(key);
    return outs || does.state === "violated" || does.state === "fired" ? [{ ...x, does, outs }] : [];
  });
  const rank = { error: 0, warning: 1, success: 2 } as const;
  reasons.sort((a, b) => rank[a.does.tone ?? "success"] - rank[b.does.tone ?? "success"]);
  const fired = [...logic.values()].filter((s) => s === "fired").length;
  const empty = Object.keys(selections).length === 0;
  const verdict = (
    <Alert
      variant={evaluation.status === "valid" ? "success" : evaluation.status === "invalid" ? "destructive" : "warning"}
      appearance="soft"
    >
      <Icon name={evaluation.status === "valid" ? "circle-check" : "circle-alert"} />
      <AlertTitle>{[capital(t(`status.${evaluation.status}`)), total].filter(Boolean).join(" · ")}</AlertTitle>
      {evaluation.missing.length ? (
        <AlertDescription>{t("missing", { names: evaluation.missing.map(words.name).join(", ") })}</AlertDescription>
      ) : null}
    </Alert>
  );
  const why = reasons.length ? (
    reasons.map((r) => (
      <Item key={keyOf(r.ref)} variant="card" size="entry" nowrap>
        <ItemContent>
          <ItemTitle>{words.title(r.ref)}</ItemTitle>
          <ItemDescription size="detail">
            {r.outs ? t("excluded", { values: values(r.outs) }) : (r.message ?? r.ref.id)}
          </ItemDescription>
        </ItemContent>
        <ItemActions>
          <Badge variant={r.does.variant}>{r.does.text}</Badge>
        </ItemActions>
      </Item>
    ))
  ) : empty ? (
    <p className="m-0 text-label font-regular text-muted-foreground">{t("nothing")}</p>
  ) : null;
  const form = (
    <>
      <ValuesForm attributes={model.attributes} states={states} selections={selections} words={words} onChange={set} />
      <span className="flex flex-wrap gap-2">
        <Button variant="ghost" onClick={random}>
          <Icon name={ShuffleIcon} />
          {t("random")}
        </Button>
        <Button variant="ghost" disabled={empty} onClick={() => choose({})}>
          {t("clear")}
        </Button>
      </span>
    </>
  );
  const eyebrow = (text: string) => (
    <span className="font-mono text-mono-label text-muted-foreground uppercase">{text}</span>
  );

  if (phone)
    return (
      <main className="flex flex-1 flex-col gap-3.5 p-4">
        {form}
        {verdict}
        {eyebrow(t("why"))}
        {why}
      </main>
    );

  const state = chosen?.kind === "attribute" ? states.get(chosen.id) : undefined;
  const attribute = state ? model.attributes.find((a) => a.id === state.id) : undefined;
  const element = chosen && chosen.kind !== "attribute" ? chosen : null;
  const mine = element ? byElement.get(keyOf(element)) : undefined;
  const text = (id: string) => textIn([...model.rules, ...model.constraints].find((x) => x.id === id)?.message, locale);
  return (
    <main className="flex min-h-0 flex-1 flex-col">
      <div className="flex h-14 flex-none items-center gap-2.5 border-b border-border px-4">
        <Badge variant="warning">{ts("draftBadge", { number })}</Badge>
        <span className="text-label">{t("title")}</span>
        <span className="flex-1" />
        {saved ? (
          <span role="status" className={saved.ok ? "text-label text-success" : "text-label text-destructive"}>
            {saved.text}
          </span>
        ) : null}
        <Link
          className={buttonClass({ variant: "ghost" })}
          href={`/app/products/${productId}/simulate${empty ? "" : `?s=${encodeURIComponent(JSON.stringify(selections))}`}`}
        >
          {t("steps")}
        </Link>
        <GraphViews productId={productId} view="simulate" compare={compare} />
        {canEdit ? (
          <Button variant="outline" disabled={pending || empty} onClick={save}>
            <Icon name={TestTube01Icon} />
            {t("saveTest")}
          </Button>
        ) : null}
      </div>
      <div className="flex min-h-0 flex-1">
        <aside
          aria-label={t("values")}
          className="flex w-65 flex-none flex-col gap-3.5 overflow-y-auto border-e border-border p-4.5"
        >
          {eyebrow(t("values"))}
          {form}
        </aside>
        <div className="relative min-w-0 flex-1">
          <Flow
            nodes={nodes}
            edges={edges}
            focus={focus}
            view="all"
            onClear={() => setChosen(null)}
            legend={
              <FlowLegend
                items={[
                  { label: t("legendFired"), tone: "primary" },
                  { label: t("legendHolds"), tone: "success" },
                  { label: t("legendExcludes"), tone: "warning" },
                  { label: t("legendIdle") },
                ]}
              />
            }
            labels={{
              map: t("mapLabel", { product: model.label }),
              zoomIn: tm("zoomIn"),
              zoomOut: tm("zoomOut"),
              fit: tm("fit"),
              overview: tm("overview"),
            }}
          />
        </div>
        <FlowPanel
          label={t("why")}
          labels={{ open: tm("panelOpen"), close: tm("panelClose") }}
          chosen={chosen && keyOf(chosen)}
        >
          {chosen ? (
            <>
              {eyebrow(
                element ? `${tm(`kind.${element.kind}`)} · ${element.id}` : `${tm("kind.attribute")} · ${chosen.id}`,
              )}
              <strong className="text-lead font-medium">{words.title(chosen)}</strong>
              {element && (element.kind === "rule" || element.kind === "constraint") ? (
                <>
                  <span>
                    <Badge variant={outcome(keyOf(element)).variant}>{outcome(keyOf(element)).text}</Badge>
                  </span>
                  {element.kind === "rule" && text(element.id) ? (
                    <p className="m-0 text-label font-regular text-muted-foreground">{text(element.id)}</p>
                  ) : null}
                  {mine ? (
                    <p className="m-0 text-label font-regular">{t("excluded", { values: values(mine) })}</p>
                  ) : null}
                </>
              ) : null}
              {state && attribute ? (
                <DescriptionList>
                  {state.source ? (
                    <DescriptionItem term={t("setBy")} mono={false}>
                      {state.defaultFrom && state.defaultFrom !== "attribute"
                        ? `${t(`source.${state.source}`)} · ${state.defaultFrom}`
                        : t(`source.${state.source}`)}
                    </DescriptionItem>
                  ) : null}
                  {state.options?.map((o) => (
                    <DescriptionItem key={String(o.id)} term={words.option(state.id, o.id)} mono={false}>
                      {o.allowed || !o.because ? (
                        <Badge variant="success">{holds(state.value, o.id) ? t("chosen") : t("allowed")}</Badge>
                      ) : (
                        <span className="text-destructive">
                          {o.because === "selected-other"
                            ? t("selectedOther")
                            : o.because.kind === "lookahead"
                              ? t("lookahead")
                              : explanationText(o.because, locale) || t("excludedBy", { id: o.because.id })}
                        </span>
                      )}
                    </DescriptionItem>
                  ))}
                  {state.range ? (
                    <DescriptionItem term={tm("values")}>
                      {t("range", { min: say(state.id, state.range.min), max: say(state.id, state.range.max) })}
                    </DescriptionItem>
                  ) : null}
                </DescriptionList>
              ) : null}
              <Button variant="link" size="inline" className="self-start" onClick={() => setChosen(null)}>
                {t("back")}
              </Button>
            </>
          ) : (
            <>
              {eyebrow(t("why"))}
              {verdict}
              {reasons.length ? (
                <DescriptionList>
                  {reasons.map((r) => (
                    <DescriptionItem
                      key={keyOf(r.ref)}
                      mono={false}
                      term={
                        <Button variant="link" size="inline" onClick={() => show(r.ref)}>
                          {r.ref.id}
                        </Button>
                      }
                    >
                      {r.outs ? t("excluded", { values: values(r.outs) }) : words.title(r.ref)}
                    </DescriptionItem>
                  ))}
                </DescriptionList>
              ) : (
                why
              )}
              <DescriptionList>
                <DescriptionItem term={t("total")}>{total ?? t("noPrice")}</DescriptionItem>
                <DescriptionItem term={t("engine")}>
                  <span suppressHydrationWarning>
                    {[ts("draftBadge", { number }).toLowerCase(), t("ms", { ms })].join(" · ")}
                  </span>
                </DescriptionItem>
              </DescriptionList>
            </>
          )}
        </FlowPanel>
      </div>
      <div className="flex h-8.5 flex-none items-center gap-4.5 border-t border-border px-4 font-mono text-caption text-muted-foreground">
        <span
          className={
            evaluation.status === "valid"
              ? "text-success"
              : evaluation.status === "invalid"
                ? "text-destructive"
                : "text-warning"
          }
        >
          ● {t(`status.${evaluation.status}`)}
        </span>
        <span>{t("totals", { fired, excluded: excluded.length })}</span>
        {/* The time it took: the server's run and the browser's never take the same. */}
        <span suppressHydrationWarning>{t("ms", { ms })}</span>
      </div>
    </main>
  );
}

const holds = (value: SelectionValue | undefined, option: string | boolean) =>
  Array.isArray(value) ? value.includes(String(option)) : value === option;
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
