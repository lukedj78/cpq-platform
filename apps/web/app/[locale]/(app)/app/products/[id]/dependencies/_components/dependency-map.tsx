"use client";

import { compile, type DraftDiagnostic, type DraftDocument, firingExample } from "@cpq-platform/engine";
import type { RuleActivity } from "@cpq-platform/services";
import { Alert, AlertDescription, AlertTitle } from "@cpq-platform/ui/components/alert";
import { Badge } from "@cpq-platform/ui/components/badge";
import { Button, buttonClass } from "@cpq-platform/ui/components/button";
import { Card } from "@cpq-platform/ui/components/card";
import { DescriptionItem, DescriptionList } from "@cpq-platform/ui/components/description-list";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@cpq-platform/ui/components/empty";
import {
  Flow,
  type FlowEdgeItem,
  FlowLegend,
  FlowNode,
  type FlowNodeItem,
  FlowPanel,
  type FlowTone,
} from "@cpq-platform/ui/components/flow";
import { Icon } from "@cpq-platform/ui/components/icon";
import { Item, ItemActions, ItemContent, ItemDescription, ItemTitle } from "@cpq-platform/ui/components/item";
import {
  SegmentedControl,
  SegmentedControlIndicator,
  SegmentedControlItem,
} from "@cpq-platform/ui/components/segmented-control";
import { Separator } from "@cpq-platform/ui/components/separator";
import { useSidebar } from "@cpq-platform/ui/components/sidebar";
import { useIsMobile } from "@cpq-platform/ui/hooks/use-mobile";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { FramePage } from "@/components/app/app-frame";
import { Link, useRouter } from "@/i18n/navigation";
import {
  aroundFindings,
  dependencyGraph,
  effectOf,
  type Finding,
  findingsOf,
  keysOf,
} from "@/lib/model/dependency-graph";
import { type ElementRef, type GraphEdge, keyOf, neighbours, pricesUsing, sameElement } from "@/lib/model/graph";
import { GraphViews } from "../../_components/graph-views";
import { kindIcon, kindTone } from "../../editor/_components/element-node";
import { useModelWords } from "../../editor/_components/use-model-words";

/** Findings listed before «Mostra tutti»: what is chosen stays in sight under them. */
const LISTED = 3;
/** Past this many links the words on them would cover one another. */
const LABELLED = 8;

const badge: Record<Finding["kind"], "destructive" | "warning" | "neutral"> = {
  cycle: "destructive",
  error: "destructive",
  conflict: "warning",
  warning: "warning",
  never: "neutral",
  unused: "neutral",
};
const nodeState = { destructive: "error", warning: "warning", neutral: undefined } as const;
const toneOf = (ref: ElementRef): FlowTone => (ref.kind === "attribute" ? "ink" : kindTone[ref.kind]);

/** Wireframe D38: what depends on what, and what the engine finds wrong in it. For reading: the editor changes it. */
export function DependencyMap({
  productId,
  code,
  number,
  base,
  document: draft,
  diagnostics,
  activity,
  canEdit,
}: {
  productId: string;
  code: string;
  /** The draft's number across the workspace. */
  number: number;
  /** The published version the draft starts from; null before the first one. */
  base: number | null;
  document: DraftDocument;
  diagnostics: DraftDiagnostic[];
  activity: RuleActivity;
  canEdit: boolean;
}) {
  const t = useTranslations("Dependencies");
  const tm = useTranslations("Map");
  const ts = useTranslations("Studio");
  const router = useRouter();
  const phone = useIsMobile();
  const model = draft.model;
  const words = useModelWords(model);
  const tried = activity.tests + activity.configurations;
  const findings = useMemo(
    // With nothing tried yet, that no Rule has fired says nothing about the Rules.
    () => findingsOf(model, diagnostics, tried ? activity.never : []),
    [model, diagnostics, activity, tried],
  );
  const [onlyProblems, setOnlyProblems] = useState(false);
  const [chosen, setChosen] = useState<ElementRef | null>(null);
  const [opened, setOpened] = useState<string | null>(null);
  const [focus, setFocus] = useState<{ node: string } | null>(null);
  const [all, setAll] = useState(false);
  const [noExample, setNoExample] = useState<string | null>(null);
  const whole = useMemo(() => dependencyGraph(model), [model]);
  const graph = useMemo(
    () => (onlyProblems ? dependencyGraph(model, aroundFindings(model, findings)) : whole),
    [onlyProblems, model, findings, whole],
  );
  const finding = findings.find((f) => f.key === opened);

  const select = useCallback((ref: ElementRef) => {
    setOpened(null);
    setChosen((now) => (sameElement(now, ref) ? null : ref));
  }, []);
  const go = (ref: ElementRef) => {
    setOpened(null);
    setChosen(ref);
    setFocus({ node: keyOf(ref) });
  };
  const show = (f: Finding) => {
    setChosen(null);
    setOpened(f.key);
    const [first] = f.refs;
    if (first) setFocus({ node: keyOf(first) });
  };

  const { nodes, edges } = useMemo(() => {
    const worst = new Map<string, Finding>();
    // The worst first: an element keeps the first finding that names it.
    for (const f of findings) for (const r of f.refs) if (!worst.has(keyOf(r))) worst.set(keyOf(r), f);
    const disputes = findings.filter((f) => f.kind === "conflict" && f.over);
    const cycles = findings.filter((f) => f.kind === "cycle").map((f) => new Set(f.refs.map(keyOf)));
    const contested = (e: GraphEdge) =>
      e.kind === "changes" &&
      disputes.some((f) => f.over === e.target.id && f.refs.some((r) => sameElement(r, e.source)));
    const circular = (e: GraphEdge) => cycles.some((c) => c.has(keyOf(e.source)) && c.has(keyOf(e.target)));

    const core = new Set(finding ? keysOf(finding) : chosen ? [keyOf(chosen)] : []);
    const lit = (e: GraphEdge) => {
      const [s, target] = [core.has(keyOf(e.source)), core.has(keyOf(e.target))];
      // A finding lights what its Rules read and the attribute in dispute; a choice, everything it touches.
      return finding ? (s && target) || (e.kind === "reads" && target) : s || target;
    };
    const active = graph.edges.filter(lit);
    const near = new Set([...core, ...active.flatMap((e) => [keyOf(e.source), keyOf(e.target)])]);
    const items: FlowNodeItem[] = graph.nodes.map((n) => {
      const found = worst.get(n.key);
      const tone = found ? badge[found.kind] : undefined;
      const selected = sameElement(chosen, n.ref);
      return {
        id: n.key,
        x: n.x,
        y: n.y,
        width: n.width,
        height: n.height,
        marked: selected || (finding !== undefined && core.has(n.key)),
        children: (
          <FlowNode
            icon={kindIcon[n.ref.kind]}
            tone={toneOf(n.ref)}
            kind={n.ref.kind === "rule" || n.ref.kind === "constraint" ? n.ref.id : tm(`kind.${n.ref.kind}`)}
            title={words.title(n.ref)}
            lines={n.ref.kind === "rule" || n.ref.kind === "constraint" ? 2 : 1}
            state={tone && nodeState[tone]}
            status={found && tone ? <Badge variant={tone}>{t(`kind.${found.kind}`)}</Badge> : null}
            selected={selected}
            dim={core.size ? !near.has(n.key) : tone === "neutral" && !onlyProblems}
            onSelect={() => select(n.ref)}
          />
        ),
      };
    });
    const at = new Map(graph.nodes.map((n) => [n.key, n.x]));
    const lines: FlowEdgeItem[] = graph.edges.map((e) => {
      const [source, target] = [keyOf(e.source), keyOf(e.target)];
      const on = lit(e);
      return {
        id: e.id,
        from: { node: source },
        to: { node: target },
        direction: (at.get(target) ?? 0) < (at.get(source) ?? 0) ? "back" : "forward",
        route: graph.routes?.get(e.id),
        dashed: e.kind === "changes",
        state:
          core.size && !on
            ? "dim"
            : circular(e)
              ? "error"
              : contested(e) || (on && finding?.kind === "conflict")
                ? "warning"
                : on
                  ? "active"
                  : "default",
        label:
          on && active.length <= LABELLED
            ? t(e.kind === "reads" ? "edge.reads" : `edge.${effectOf(model, e.source.id, e.target.id)}`)
            : undefined,
      };
    });
    return { nodes: items, edges: lines };
  }, [graph, findings, finding, chosen, onlyProblems, model, words, select, t, tm]);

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

  const nameOf = (ref: ElementRef) => (ref.kind === "rule" || ref.kind === "constraint" ? ref.id : words.title(ref));
  const titleOf = (f: Finding) =>
    f.refs.length ? f.refs.map(nameOf).join(f.kind === "cycle" ? " → " : ` ${tm("and")} `) : t("whole");
  const textOf = (f: Finding): string => {
    const [first, second] = f.refs.map(nameOf);
    if (f.kind === "conflict" && second && f.over)
      return t("text.conflict", { a: first ?? "", b: second, attribute: words.name(f.over) });
    if (f.kind === "cycle") return t("text.cycle");
    if (f.kind === "never") return t("text.never");
    if (f.kind === "unused")
      return t("text.unused", { tests: activity.tests, configurations: activity.configurations });
    return f.message ?? "";
  };
  /** Opens the simulation on a configuration that sets the Rule off, ready to be saved as a test. */
  const example = (f: Finding) => {
    const selections = f.refs[0] ? firingExample(compile(model), f.refs[0].id) : undefined;
    if (selections)
      router.push(`/app/products/${productId}/simulate?view=graph&s=${encodeURIComponent(JSON.stringify(selections))}`);
    else setNoExample(f.key);
  };
  const editorOf = (ref: ElementRef) => `/app/products/${productId}/editor?el=${ref.kind}:${ref.id}`;

  const count = (kind: Finding["kind"]) => findings.filter((f) => f.kind === kind).length;
  const cycles = count("cycle");
  const conflicts = count("conflict");
  const idle = count("never") + count("unused");
  const eyebrow = (text: string) => (
    <span className="font-mono text-mono-label text-muted-foreground uppercase">{text}</span>
  );
  const clean = (
    <Alert variant="success" appearance="soft">
      <Icon name="circle-check" />
      <AlertTitle>{t("clean")}</AlertTitle>
      <AlertDescription>{t(tried ? "cleanText" : "cleanUntried")}</AlertDescription>
    </Alert>
  );
  const frame = (
    <FramePage
      crumb={[{ label: code, href: `/app/products/${productId}` }, t("crumb")]}
      title={t("crumb")}
      detail={`${code} · ${ts("draftBadge", { number }).toLowerCase()}`}
      back={`/app/products/${productId}/editor`}
      wide
    />
  );

  if (phone)
    return (
      <>
        {frame}
        <main className="flex flex-1 flex-col gap-3.5 p-4">
          <span className="flex flex-wrap gap-1.5">
            <Badge variant={cycles ? "destructive" : "success"}>{t("cycles", { count: cycles })}</Badge>
            <Badge variant={conflicts ? "warning" : "success"}>{t("conflicts", { count: conflicts })}</Badge>
            {idle ? <Badge variant="neutral">{t("idle", { count: idle })}</Badge> : null}
          </span>
          {findings.length
            ? findings.map((f) => (
                <Item
                  key={f.key}
                  variant="card"
                  size="entry"
                  nowrap
                  render={f.refs[0] ? <Link href={editorOf(f.refs[0])} /> : undefined}
                >
                  <ItemContent>
                    <ItemTitle>{titleOf(f)}</ItemTitle>
                    <ItemDescription size="detail">{textOf(f)}</ItemDescription>
                  </ItemContent>
                  <ItemActions>
                    <Badge variant={badge[f.kind]}>{t(`kind.${f.kind}`)}</Badge>
                  </ItemActions>
                </Item>
              ))
            : clean}
          <Alert variant="neutral" appearance="soft">
            <Icon name="info" />
            <AlertTitle>{t("phoneNoteTitle")}</AlertTitle>
            <AlertDescription>{t("phoneNote")}</AlertDescription>
          </Alert>
        </main>
      </>
    );

  const links = (term: string, refs: ElementRef[]) =>
    refs.length ? (
      <DescriptionItem term={term} mono={false}>
        <span className="flex flex-col items-end gap-1">
          {refs.map((r) => (
            <Button key={keyOf(r)} variant="link" size="inline" onClick={() => go(r)}>
              {nameOf(r)}
            </Button>
          ))}
        </span>
      </DescriptionItem>
    ) : null;
  const prices =
    chosen?.kind === "attribute" || chosen?.kind === "formula" ? pricesUsing(draft.priceLists, chosen.id) : [];
  const around = chosen ? whole.edges : [];
  const listed = all ? findings : findings.slice(0, LISTED);

  return (
    <>
      {frame}
      <main className="flex min-h-0 flex-1 flex-col">
        <div className="flex h-14 flex-none items-center gap-2.5 border-b border-border px-4">
          <Badge variant="warning">{ts("draftBadge", { number })}</Badge>
          <span className="text-label">{t("title")}</span>
          <span className="flex-1" />
          <GraphViews productId={productId} view="dependencies" compare={base !== null} />
          <Separator orientation="vertical" className="h-5 data-[orientation=vertical]:self-center" />
          <SegmentedControl<"all" | "problems">
            aria-label={tm("scope")}
            value={onlyProblems ? "problems" : "all"}
            onValueChange={(v) => setOnlyProblems(v === "problems")}
          >
            <SegmentedControlIndicator />
            <SegmentedControlItem value="all">{tm("all")}</SegmentedControlItem>
            <SegmentedControlItem value="problems" disabled={!findings.some((f) => f.refs.length)}>
              {t("onlyProblems")}
            </SegmentedControlItem>
          </SegmentedControl>
        </div>
        <div className="flex min-h-0 flex-1">
          <div className="relative min-w-0 flex-1">
            {graph.nodes.length ? (
              <Flow
                nodes={nodes}
                edges={edges}
                focus={focus}
                view={onlyProblems ? "problems" : "all"}
                onClear={() => {
                  setChosen(null);
                  setOpened(null);
                }}
                legend={
                  <FlowLegend
                    items={[
                      { label: tm("legendReads") },
                      { label: tm("legendChanges"), dashed: true },
                      { label: t("legendConflict"), tone: "warning", dashed: true },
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
            ) : (
              <Empty className="h-full">
                <EmptyHeader>
                  <EmptyTitle>{t("emptyTitle")}</EmptyTitle>
                  <EmptyDescription>{t("emptyText")}</EmptyDescription>
                </EmptyHeader>
              </Empty>
            )}
          </div>
          <FlowPanel
            label={t("found")}
            labels={{ open: tm("panelOpen"), close: tm("panelClose") }}
            chosen={chosen ? keyOf(chosen) : opened}
          >
            {eyebrow(t("found"))}
            {findings.length ? null : clean}
            {listed.map((f) => (
              <Card key={f.key} padding="row" gap="xs" data-kind={f.kind}>
                <span className="flex items-center gap-2">
                  <Badge variant={badge[f.kind]}>{t(`kind.${f.kind}`)}</Badge>
                  <strong className="min-w-0 truncate text-label font-medium">{titleOf(f)}</strong>
                </span>
                <span className="text-caption text-muted-foreground">
                  {noExample === f.key ? t("noExample") : textOf(f)}
                </span>
                <span className="flex flex-wrap gap-x-4 gap-y-1">
                  {f.refs.length ? (
                    <Button variant="link" size="inline" aria-pressed={opened === f.key} onClick={() => show(f)}>
                      {t("show")}
                    </Button>
                  ) : null}
                  {f.kind === "unused" && canEdit ? (
                    <Button variant="link" size="inline" disabled={noExample === f.key} onClick={() => example(f)}>
                      {t("example")}
                    </Button>
                  ) : null}
                </span>
              </Card>
            ))}
            {findings.length > LISTED ? (
              <Button variant="link" size="inline" className="self-start" onClick={() => setAll(!all)}>
                {all ? t("less") : t("more", { count: findings.length })}
              </Button>
            ) : null}
            {chosen ? (
              <>
                {eyebrow(t("selected", { name: nameOf(chosen) }))}
                {chosen.kind === "rule" || chosen.kind === "constraint" ? (
                  <strong className="text-label font-medium">{words.title(chosen)}</strong>
                ) : null}
                <DescriptionList>
                  {links(tm("readsWhat"), neighbours(around, chosen, "reads", "source"))}
                  {links(tm("changesWhat"), neighbours(around, chosen, "changes", "target"))}
                  {links(tm("readBy"), neighbours(around, chosen, "reads", "target"))}
                  {links(tm("changedBy"), neighbours(around, chosen, "changes", "source"))}
                  {prices.length ? (
                    <DescriptionItem term={tm("inPrices")} mono={false}>
                      {prices.map((p) => p.label).join(", ")}
                    </DescriptionItem>
                  ) : null}
                </DescriptionList>
                <Link className={buttonClass({ variant: "outline" })} href={editorOf(chosen)}>
                  <Icon name="pencil" />
                  {t("openInEditor")}
                </Link>
              </>
            ) : (
              <p className="m-0 text-label font-regular text-muted-foreground">{t("hint")}</p>
            )}
          </FlowPanel>
        </div>
        <div className="flex h-8.5 flex-none items-center gap-4.5 border-t border-border px-4 font-mono text-caption text-muted-foreground">
          <span className={cycles ? "text-destructive" : "text-success"}>● {t("cycles", { count: cycles })}</span>
          <span className={conflicts ? "text-warning" : "text-success"}>● {t("conflicts", { count: conflicts })}</span>
          <span>{t("idleRules", { count: idle })}</span>
          <span>{t("links", { count: whole.edges.length })}</span>
        </div>
      </main>
    </>
  );
}
