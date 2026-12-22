"use client";

import type { DraftView } from "@cpq-platform/services";
import { Alert, AlertDescription } from "@cpq-platform/ui/components/alert";
import { Badge } from "@cpq-platform/ui/components/badge";
import { Button, buttonClass } from "@cpq-platform/ui/components/button";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@cpq-platform/ui/components/empty";
import { Flow, type FlowEdgeItem, FlowLegend, type FlowNodeItem } from "@cpq-platform/ui/components/flow";
import { Icon } from "@cpq-platform/ui/components/icon";
import {
  SegmentedControl,
  SegmentedControlIndicator,
  SegmentedControlItem,
} from "@cpq-platform/ui/components/segmented-control";
import { Separator } from "@cpq-platform/ui/components/separator";
import { useSidebar } from "@cpq-platform/ui/components/sidebar";
import { useIsMobile } from "@cpq-platform/ui/hooks/use-mobile";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { FramePage } from "@/components/app/app-frame";
import { Link, useRouter } from "@/i18n/navigation";
import {
  type ElementKind,
  type ElementRef,
  edgesAround,
  elementOf,
  type GraphEdge,
  keyOf,
  modelAround,
  modelGraph,
  NODE,
  nodeKeyOf,
  sameElement,
} from "@/lib/model/graph";
import { applyCommandAction, redoAction, reviewAction, undoAction } from "../../../actions";
import { StudioContext } from "../../_components/studio-context";
import { type EditTarget, ElementDialog } from "./element-dialog";
import type { ChangeElement } from "./element-fields";
import { ElementList } from "./element-list";
import { ElementNode, type Marks } from "./element-node";
import { Inspector } from "./inspector";
import { Outline } from "./outline";
import { useModelWords } from "./use-model-words";

type Settled = { ok: true; data: DraftView } | { ok: false; message: string };

/** Wireframe D3: the map in the middle, what the model is made of on the left, what is chosen on the right. */
export function MapEditor({
  productId,
  code,
  base,
  initialDraft,
  open,
  canEdit,
}: {
  productId: string;
  code: string;
  /** The published version the draft starts from; null before the first one. */
  base: number | null;
  initialDraft: DraftView;
  /** The element to open on, from a link. */
  open: ElementRef | null;
  canEdit: boolean;
}) {
  const t = useTranslations("Map");
  const ts = useTranslations("Studio");
  const router = useRouter();
  const phone = useIsMobile();
  const [draft, setDraft] = useState(initialDraft);
  const [chosen, setChosen] = useState<ElementRef | null>(open);
  const [focus, setFocus] = useState<{ node: string } | null>(() => {
    const node = open ? nodeKeyOf(modelGraph(initialDraft.document.model), open) : undefined;
    return node ? { node } : null;
  });
  const [editing, setEditing] = useState<EditTarget | null>(null);
  const [refused, setRefused] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const model = draft.document.model;
  const words = useModelWords(model);
  const graph = useMemo(() => modelGraph(model), [model]);

  const latest = useRef(initialDraft);
  const settle = (r: Settled) => {
    if (r.ok) {
      latest.current = r.data;
      setDraft(r.data);
    }
    setRefused(r.ok ? null : r.message);
    return r.ok;
  };
  const run = (fn: () => Promise<Settled>) =>
    new Promise<boolean>((resolve) => {
      startTransition(async () => resolve(settle(await fn())));
    });
  const apply = (command: unknown) => run(() => applyCommandAction(productId, command));

  // The panel's fields save on their own: one at a time, each on the element as the one before left it.
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const change: ChangeElement = (ref, patch) => {
    const next = queue.current.then(() => {
      const now = latest.current.document.model;
      const lists = {
        module: now.modules,
        attribute: now.attributes,
        rule: now.rules,
        constraint: now.constraints,
        formula: now.formulas,
      };
      const element = lists[ref.kind].find((x) => x.id === ref.id);
      return element ? apply({ type: `${ref.kind}.update`, [ref.kind]: patch(element as never) }) : false;
    });
    queue.current = next.catch(() => undefined);
    return next;
  };

  /** The engine's findings by element, on the map's nodes and in the panel. */
  const marks: Marks = useMemo(() => {
    const m: Marks = new Map();
    for (const d of draft.diagnostics) {
      const ref = elementOf(model, d);
      if (ref) m.set(keyOf(ref), [...(m.get(keyOf(ref)) ?? []), d]);
    }
    return m;
  }, [draft.diagnostics, model]);

  const exists = (ref: ElementRef | null) =>
    ref !== null &&
    (ref.kind === "attribute"
      ? model.attributes.some((a) => a.id === ref.id)
      : graph.nodes.some((n) => n.key === keyOf(ref)));
  // What was chosen can go with an undo.
  const selected = exists(chosen) ? chosen : null;

  const choose = useCallback((ref: ElementRef) => setChosen((now) => (sameElement(now, ref) ? null : ref)), []);
  const show = (ref: ElementRef) => {
    setChosen(ref);
    const node = nodeKeyOf(graph, ref);
    // The map of the linked ones is framed on its own.
    if (node && !linkedOnly) setFocus({ node });
  };

  // «Solo collegati»: the map of what the chosen element touches, close enough to read whatever the model's size.
  const [linkedOnly, setLinkedOnly] = useState(false);
  const chosenKey = selected ? keyOf(selected) : null;
  // biome-ignore lint/correctness/useExhaustiveDependencies: the element is its key
  const shown = useMemo(
    () => (linkedOnly && selected ? modelGraph(modelAround(model, selected)) : graph),
    [linkedOnly, chosenKey, model, graph],
  );

  const { nodes, edges } = useMemo(() => {
    const graph = shown;
    const around = selected ? edgesAround(graph, selected) : [];
    const lit = new Set(around.map((e) => e.id));
    const near = new Set<string>();
    const home = selected ? nodeKeyOf(graph, selected) : undefined;
    if (selected) {
      near.add(home ?? "");
      for (const e of around) for (const end of [e.source, e.target]) near.add(nodeKeyOf(graph, end) ?? "");
    }
    const failing = (ref: ElementRef) => marks.get(keyOf(ref))?.some((d) => d.level === "error") ?? false;
    const place = (ref: ElementRef) => ({
      node: nodeKeyOf(graph, ref) ?? "",
      row: ref.kind === "attribute" ? ref.id : undefined,
    });
    const toEdge = (e: GraphEdge): FlowEdgeItem => ({
      id: e.id,
      from: place(e.source),
      to: place(e.target),
      direction: e.kind === "changes" ? "back" : "forward",
      route: graph.routes?.get(e.id),
      dashed: e.kind === "changes",
      state: lit.has(e.id)
        ? "active"
        : selected
          ? "dim"
          : failing(e.kind === "changes" ? e.source : e.target)
            ? "error"
            : "default",
    });
    const items: FlowNodeItem[] = graph.nodes.map((n) => ({
      id: n.key,
      x: n.x,
      y: n.y,
      width: NODE.width,
      height: n.height,
      marked: n.key === home,
      children: (
        <ElementNode
          node={n}
          model={model}
          words={words}
          marks={marks}
          selected={n.key === home ? selected : null}
          dim={selected !== null && !near.has(n.key)}
          onSelect={choose}
        />
      ),
    }));
    return { nodes: items, edges: graph.edges.map(toEdge) };
  }, [shown, model, words, marks, selected, choose]);

  // The map takes the room of the app's menu (D3): it closes on the way in and comes back on the way out.
  const { open: menuOpen, setOpen: setMenu } = useSidebar();
  const menuWas = useRef(menuOpen);
  useEffect(() => {
    const was = menuWas.current;
    setMenu(false);
    return () => {
      setMenu(was);
    };
  }, [setMenu]);

  const errors = draft.diagnostics.filter((d) => d.level === "error").length;
  const warnings = draft.diagnostics.length - errors;
  const review =
    canEdit && draft.status === "editing" ? (
      <Button
        size={phone ? "bar" : "default"}
        disabled={pending || !draft.publishable || draft.commandCount === 0}
        onClick={() => void run(() => reviewAction(productId, "request"))}
      >
        <Icon name="send" />
        {t("review")}
      </Button>
    ) : null;
  const status = (
    <Badge variant={draft.status === "in_review" ? "info" : draft.status === "approved" ? "success" : "warning"}>
      {draft.status === "editing" ? ts("draftBadge", { number: draft.number }) : ts(`status.${draft.status}`)}
    </Badge>
  );
  const alert = refused ? (
    <Alert variant="destructive">
      <AlertDescription>{ts("error", { message: refused })}</AlertDescription>
    </Alert>
  ) : null;
  const add = canEdit
    ? (kind: ElementKind) => setEditing({ kind, module: selected?.kind === "module" ? selected.id : undefined })
    : undefined;
  /** A copy to start the next one from: same words, its own id, for the modeler to correct. */
  const duplicate = async (ref: ElementRef) => {
    const list = { rule: model.rules, constraint: model.constraints }[ref.kind as "rule" | "constraint"];
    const source = list?.find((x) => x.id === ref.id);
    if (!source) return;
    const base = ref.id.replace(/_copy\d*$/, "");
    let id = `${base}_copy`;
    for (let n = 2; list.some((x) => x.id === id); n++) id = `${base}_copy${n}`;
    if (await apply({ type: `${ref.kind}.add`, [ref.kind]: { ...source, id } })) setChosen({ kind: ref.kind, id });
  };
  const empty = graph.nodes.length === 0;

  return (
    <StudioContext.Provider
      value={{
        productId,
        draft,
        canEdit,
        apply,
        pending,
        openTab: (tab) => router.push(`/app/products/${productId}?tab=${tab}`),
      }}
    >
      <FramePage
        crumb={[code, t("crumb")]}
        title={t("phoneTitle", { code })}
        detail={`${ts("draftBadge", { number: draft.number })} · ${ts("changes", { count: draft.commandCount })}`}
        back={`/app/products/${productId}`}
        wide
      />
      <main className="flex min-h-0 flex-1 flex-col">
        <div className="flex h-14 flex-none items-center gap-2.5 border-b border-border px-4 max-md:hidden">
          {status}
          <span className="text-label font-regular text-muted-foreground">
            {ts("changes", { count: draft.commandCount })}
          </span>
          <span className="flex-1" />
          {base && draft.commandCount > 0 ? (
            <Link
              className={buttonClass({ variant: "ghost" })}
              href={`/app/products/${productId}/versions/compare?view=graph&to=draft`}
            >
              <Icon name="arrow-right-left" />
              {t("compareWith", { number: base })}
            </Link>
          ) : null}
          <SegmentedControl<"map" | "list">
            aria-label={t("view")}
            value="map"
            onValueChange={(v) => (v === "list" ? router.push(`/app/products/${productId}?tab=editor`) : null)}
          >
            <SegmentedControlIndicator />
            <SegmentedControlItem value="map">{t("map")}</SegmentedControlItem>
            <SegmentedControlItem value="list">{t("list")}</SegmentedControlItem>
          </SegmentedControl>
          {canEdit ? (
            <>
              <Separator orientation="vertical" className="h-5 data-[orientation=vertical]:self-center" />
              <Button
                variant="ghost"
                size="icon"
                aria-label={t("undo")}
                disabled={pending || draft.commandCount === 0}
                onClick={() => void run(() => undoAction(productId))}
              >
                <Icon name="undo" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                aria-label={t("redo")}
                disabled={pending || draft.redoCount === 0}
                onClick={() => void run(() => redoAction(productId))}
              >
                <Icon name="redo" />
              </Button>
            </>
          ) : null}
          <Link className={buttonClass({ variant: "ghost" })} href={`/app/products/${productId}/dependencies`}>
            <Icon name="workflow" />
            {t("dependencies")}
          </Link>
          <Link className={buttonClass({ variant: "outline" })} href={`/app/products/${productId}/simulate?view=graph`}>
            <Icon name="play" />
            {ts("simulate")}
          </Link>
          {review}
        </div>
        {phone ? (
          <ElementList
            graph={graph}
            model={model}
            words={words}
            marks={marks}
            status={status}
            errors={errors}
            warnings={warnings}
            alert={alert}
            onOpen={canEdit ? (ref) => setEditing({ kind: ref.kind, id: ref.id }) : undefined}
            onAdd={add}
            review={review}
          />
        ) : (
          <div className="flex min-h-0 flex-1 max-md:hidden">
            <Outline
              graph={graph}
              model={model}
              words={words}
              marks={marks}
              selected={selected}
              onSelect={show}
              onAdd={add}
            />
            <div className="relative min-w-0 flex-1">
              {empty ? (
                <Empty className="h-full">
                  <EmptyHeader>
                    <EmptyTitle>{t("emptyTitle")}</EmptyTitle>
                    <EmptyDescription>{t(canEdit ? "emptyText" : "emptyRead")}</EmptyDescription>
                  </EmptyHeader>
                </Empty>
              ) : (
                <Flow
                  nodes={nodes}
                  edges={edges}
                  focus={focus}
                  view={linkedOnly && chosenKey ? chosenKey : "all"}
                  legend={
                    <span className="flex items-center gap-2">
                      <SegmentedControl<"all" | "linked">
                        size="sm"
                        aria-label={t("scope")}
                        value={linkedOnly ? "linked" : "all"}
                        onValueChange={(v) => setLinkedOnly(v === "linked")}
                      >
                        <SegmentedControlIndicator />
                        <SegmentedControlItem value="all">{t("all")}</SegmentedControlItem>
                        <SegmentedControlItem value="linked" disabled={!selected && !linkedOnly}>
                          {t("linked")}
                        </SegmentedControlItem>
                      </SegmentedControl>
                      <FlowLegend items={[{ label: t("legendReads") }, { label: t("legendChanges"), dashed: true }]} />
                    </span>
                  }
                  onClear={() => setChosen(null)}
                  labels={{
                    map: t("mapLabel", { product: model.label }),
                    zoomIn: t("zoomIn"),
                    zoomOut: t("zoomOut"),
                    fit: t("fit"),
                    overview: t("overview"),
                  }}
                />
              )}
              {alert ? <div className="absolute inset-x-4 top-4 z-10">{alert}</div> : null}
            </div>
            <Inspector
              graph={graph}
              model={model}
              priceLists={draft.document.priceLists}
              words={words}
              marks={marks}
              diagnostics={draft.diagnostics}
              selected={selected}
              onSelect={show}
              onEdit={canEdit ? (ref) => setEditing({ kind: ref.kind, id: ref.id }) : undefined}
              onRemove={
                canEdit
                  ? async (ref) => {
                      if (await apply({ type: `${ref.kind}.remove`, id: ref.id })) setChosen(null);
                    }
                  : undefined
              }
              onChange={canEdit ? change : undefined}
              onDuplicate={canEdit ? (ref) => void duplicate(ref) : undefined}
              pending={pending}
            />
          </div>
        )}
        <div className="flex h-8.5 flex-none items-center gap-4.5 border-t border-border px-4 font-mono text-caption text-muted-foreground max-md:hidden">
          <span className={errors ? "text-destructive" : "text-success"}>● {t("errors", { count: errors })}</span>
          {warnings ? <span className="text-warning">● {t("warnings", { count: warnings })}</span> : null}
          <span>
            {t("totals", {
              rules: model.rules.length,
              constraints: model.constraints.length,
              formulas: model.formulas.length,
            })}
          </span>
          <span className="flex-1" />
          <span>
            {base ? `v${base} → ` : ""}
            {ts("draftBadge", { number: draft.number }).toLowerCase()}
          </span>
        </div>
        {editing ? (
          <ElementDialog
            target={editing}
            onClose={() => setEditing(null)}
            onSaved={(ref) => {
              setEditing(null);
              setChosen(ref);
            }}
          />
        ) : null}
      </main>
    </StudioContext.Provider>
  );
}
