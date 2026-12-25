"use client";

import { applyCommand } from "@cpq-platform/engine";
import type { DraftView } from "@cpq-platform/services";
import { Alert, AlertDescription } from "@cpq-platform/ui/components/alert";
import { Badge } from "@cpq-platform/ui/components/badge";
import { Button } from "@cpq-platform/ui/components/button";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@cpq-platform/ui/components/empty";
import { Flow, type FlowEdgeItem, FlowLegend, type FlowNodeItem } from "@cpq-platform/ui/components/flow";
import { Icon } from "@cpq-platform/ui/components/icon";
import {
  SegmentedControl,
  SegmentedControlIndicator,
  SegmentedControlItem,
} from "@cpq-platform/ui/components/segmented-control";
import { useIsMobile } from "@cpq-platform/ui/hooks/use-mobile";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useCallback, useMemo, useRef, useState, useTransition } from "react";
import { useEveTopic } from "@/components/app/eve-panel";
import { useRouter } from "@/i18n/navigation";
import { acrossGraph } from "@/lib/model/across";
import { type Connection, connection } from "@/lib/model/connect";
import {
  type ElementKind,
  type ElementRef,
  edgesAround,
  edgesOf,
  elementOf,
  type GraphEdge,
  keyOf,
  modelAround,
  modelGraph,
  NODE,
  nodeKeyOf,
  nodeKeysOf,
  placeOf,
  refOf,
  sameElement,
} from "@/lib/model/graph";
import { calledOf } from "@/lib/model/names";
import { proposedKeys } from "@/lib/model/proposal";
import { useShortcut } from "@/lib/use-shortcut";
import { applyCommandAction, discardDraftAction, draftAction, redoAction, undoAction } from "../../../actions";
import { DiscardDraft } from "../../_components/discard-draft";
import { ElementTables } from "../../_components/element-tables";
import type { Shape } from "../../_components/graph-views";
import { titlesOf } from "../../_components/map-titles";
import { ModelFrame, useDraftMark } from "../../_components/model-frame";
import {
  type Reopened,
  ReopenedAlert,
  type ReviewRights,
  ReviewSteps,
  reopenedBy,
} from "../../_components/review-steps";
import { StudioContext } from "../../_components/studio-context";
import { type Refused, useRefusal } from "../../_components/use-refusal";
import { type EditTarget, ElementDialog } from "./element-dialog";
import type { ChangeElement } from "./element-fields";
import { ElementList } from "./element-list";
import { ElementNode, isLoose, type Marks } from "./element-node";
import { Inspector } from "./inspector";
import { LinkDialog, LinkTargetDialog } from "./link-dialog";
import { Outline } from "./outline";
import { useModelWords } from "./use-model-words";

type Settled = { ok: true; data: DraftView } | Refused;

/** Wireframe D3: the map in the middle, what the model is made of on the left, what is chosen on the right. */
export function MapEditor({
  productId,
  code,
  base,
  initialDraft,
  open,
  permissions,
  userId,
  nextNumber,
}: {
  productId: string;
  code: string;
  /** The published version the draft starts from; null before the first one. */
  base: number | null;
  initialDraft: DraftView;
  /** The element to open on, from a link. */
  open: ElementRef | null;
  permissions: ReviewRights;
  userId: string;
  /** The version the draft would be published as. */
  nextNumber: number;
}) {
  const canEdit = permissions.edit;
  const t = useTranslations("Map");
  const ts = useTranslations("Studio");
  const router = useRouter();
  const phone = useIsMobile();
  const [draft, setDraft] = useState(initialDraft);
  // In the address, so the browser's Back goes from one to the other; the draft and what is chosen stay as they are.
  const shape: Shape = useSearchParams().get("view") === "list" ? "list" : "map";
  const reshape = (next: Shape) => {
    const url = new URL(window.location.href);
    if (next === "list") url.searchParams.set("view", "list");
    else url.searchParams.delete("view");
    window.history.pushState(null, "", url);
    setRefused(null);
  };
  const [chosen, setChosen] = useState<ElementRef | null>(open);
  const [focus, setFocus] = useState<{ node: string } | null>(() => {
    const node = open ? nodeKeyOf(modelGraph(initialDraft.document.model), open) : undefined;
    return node ? { node } : null;
  });
  const [editing, setForm] = useState<EditTarget | null>(null);
  /** Drawn, waiting for what it means; or its first end alone, chosen in the panel. */
  const [linking, setLinking] = useState<Connection | null>(null);
  const [linkFrom, setLinkFrom] = useState<ElementRef | null>(null);
  const [refused, setRefused] = useState<string | null>(null);
  const [reopened, setReopened] = useState<Reopened>(null);
  const refusal = useRefusal();
  // What was refused is about the step before: a form opened or closed, or another element, takes it off.
  const setEditing = (target: EditTarget | null) => {
    setRefused(null);
    setForm(target);
  };
  const [pending, startTransition] = useTransition();
  const model = draft.document.model;
  const words = useModelWords(model);
  // F3.7.11 (board F1): the change eve proposes, drawn on the map until the person answers it in eve's panel.
  const [proposal, setProposal] = useState<unknown>(null);
  const proposed = useMemo(() => {
    if (!proposal) return null;
    const r = applyCommand(draft.document, proposal);
    return r.ok ? { model: r.document.model, keys: proposedKeys(model, r.document.model) } : null;
  }, [proposal, draft.document, model]);
  /** What the map draws: the draft, or the draft with eve's change on it. */
  const drawn = proposed?.model ?? model;
  const graph = useMemo(() => modelGraph(drawn), [drawn]);

  const latest = useRef(initialDraft);
  const settle = (r: Settled, change: boolean) => {
    if (r.ok) {
      setReopened(change ? reopenedBy(latest.current, r.data) : null);
      latest.current = r.data;
      setDraft(r.data);
    }
    setRefused(r.ok ? null : refusal(r));
    return r.ok;
  };
  /** `change`: it alters the model, so a draft in review goes back to being edited. */
  const run = (fn: () => Promise<Settled>, change = false) =>
    new Promise<boolean>((resolve) => {
      startTransition(async () => resolve(settle(await fn(), change)));
    });
  const apply = (command: unknown, inPlace = false) =>
    run(() => applyCommandAction(productId, command, { inPlace }), true);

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
      return element ? apply({ type: `${ref.kind}.update`, [ref.kind]: patch(element as never) }, true) : false;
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

  const choose = useCallback((ref: ElementRef) => {
    setRefused(null);
    setChosen((now) => (sameElement(now, ref) ? null : ref));
  }, []);
  const show = (ref: ElementRef) => {
    setRefused(null);
    setChosen(ref);
    const node = nodeKeyOf(graph, ref);
    // The map of the linked ones is framed on its own.
    if (node && !linkedOnly) setFocus({ node });
  };

  // «Solo collegati»: the map of what the chosen element touches, close enough to read whatever the model's size.
  const [linkedOnly, setLinkedOnly] = useState(false);
  const chosenKey = selected ? keyOf(selected) : null;
  // biome-ignore lint/correctness/useExhaustiveDependencies: the element is its key
  const shown = useMemo(() => {
    if (!linkedOnly || !selected) return graph;
    const part = modelAround(drawn, selected);
    return acrossGraph(part, edgesOf(part));
  }, [linkedOnly, chosenKey, drawn, graph]);

  const { nodes, edges, titles } = useMemo(() => {
    const graph = shown;
    const around = selected ? edgesAround(graph, selected) : [];
    const lit = new Set(around.map((e) => e.id));
    const homes = new Set(selected ? nodeKeysOf(graph, selected) : []);
    const near = new Set(homes);
    for (const e of around) {
      const { from, to } = placeOf(graph, e);
      near.add(from.node).add(to.node);
    }
    const failing = (ref: ElementRef) => marks.get(keyOf(ref))?.some((d) => d.level === "error") ?? false;
    const toEdge = (e: GraphEdge): FlowEdgeItem => ({
      ...placeOf(graph, e),
      // A link eve's change adds: dashed, in the proposal's colour.
      dashed: e.kind === "changes" || (proposed?.keys.edges.has(e.id) ?? false),
      label: words.link(e),
      cue: words.cue(e),
      quietLabel: graph.crowded && !lit.has(e.id),
      state:
        lit.has(e.id) || proposed?.keys.edges.has(e.id)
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
      marked: homes.has(n.key),
      children: (
        <ElementNode
          node={n}
          model={drawn}
          proposed={
            proposed
              ? proposed.keys.nodes.has(keyOf(n)) ||
                n.attributes.some((a) => proposed.keys.nodes.has(`attribute:${a.id}`))
              : false
          }
          words={words}
          marks={marks}
          selected={homes.has(n.key) ? selected : null}
          dim={selected !== null && !near.has(n.key)}
          onSelect={choose}
        />
      ),
    }));
    return { nodes: items, edges: graph.edges.map(toEdge), titles: titlesOf(graph.titles, words, NODE.width) };
  }, [shown, drawn, proposed, words, marks, selected, choose]);

  const review =
    draft.status === "editing" && !canEdit ? null : (
      <ReviewSteps
        productId={productId}
        draft={draft}
        permissions={permissions}
        userId={userId}
        nextNumber={nextNumber}
        pending={pending}
        run={run}
        onPublished={() => router.refresh()}
        size={phone ? "bar" : undefined}
      />
    );
  const mark = useDraftMark(draft);
  const status = (
    <Badge variant={draft.status === "in_review" ? "info" : draft.status === "approved" ? "success" : mark?.variant}>
      {draft.status === "editing" ? mark?.text : ts(`status.${draft.status}`)}
    </Badge>
  );
  const alert = refused ? (
    <Alert variant="destructive">
      <AlertDescription>{refused}</AlertDescription>
    </Alert>
  ) : reopened ? (
    <ReopenedAlert was={reopened} onClose={() => setReopened(null)} />
  ) : null;
  /** The module one is working in: a new attribute starts there. */
  const here =
    selected?.kind === "module" && !isLoose(selected)
      ? selected.id
      : selected?.kind === "attribute"
        ? model.attributes.find((a) => a.id === selected.id)?.module
        : undefined;
  /** A line drawn by hand, or chosen from the panel: what it still has to say is asked, then it is saved. */
  const connect = (from: ElementRef, to: ElementRef) => {
    setLinkFrom(null);
    const link = connection(model, from, to);
    if (!link) return setRefused(t("linkCannot", { from: words.called(from), to: words.called(to) }));
    if (link.makes === "new") return setEditing({ kind: "rule", link: { from: from.id, to: to.id } });
    setRefused(null);
    if (link.makes !== "toggle") return setLinking(link);
    const module = model.modules.find((m) => m.id === to.id);
    void apply({ type: "module.update", module: { ...module, toggle: from.id } }).then((ok) =>
      ok ? setChosen(to) : null,
    );
  };
  const add = canEdit ? (kind: ElementKind) => setEditing({ kind, module: here }) : undefined;
  /** A copy to start the next one from: same words, its own id, for the modeler to correct. */
  const duplicate = async (ref: ElementRef) => {
    const list = { rule: model.rules, constraint: model.constraints }[ref.kind as "rule" | "constraint"];
    const source = list?.find((x) => x.id === ref.id);
    if (!source) return;
    const base = ref.id.replace(/_copy\d*$/, "");
    let id = `${base}_copy`;
    for (let n = 2; list.some((x) => x.id === id); n++) id = `${base}_copy${n}`;
    if (
      await apply({
        type: `${ref.kind}.add`,
        [ref.kind]: { ...source, id, label: ts("copyOf", { name: calledOf(source) }) },
      })
    )
      setChosen({ kind: ref.kind, id });
  };
  // Board F1: eve works on this product's draft; a change the person accepted there shows here at once.
  useEveTopic({
    productId,
    code,
    draft: mark?.text.toLowerCase() ?? "",
    onDraftChanged: () => void run(() => draftAction(productId), true),
    onProposal: setProposal,
  });
  /** How many changes since the last version; before the first one there is nothing to count from. */
  const counted = draft.baseVersionId ? ts("changes", { count: draft.commandCount }) : null;
  const empty = graph.nodes.length === 0;
  // Board C31's keys: each does what its button does, and nothing where the button is off.
  const still = canEdit && !pending;
  useShortcut("n", () => setEditing({ kind: "attribute", module: here }), { enabled: still });
  useShortcut("mod+z", () => void run(() => undoAction(productId), true), { enabled: still && draft.commandCount > 0 });
  useShortcut("mod+shift+z", () => void run(() => redoAction(productId), true), {
    enabled: still && draft.redoCount > 0,
  });
  /** What takes changes back: the last one, one taken back, all of them. */
  const back = (size: "icon" | "touch") => (
    <>
      <Button
        variant="ghost"
        size={size}
        aria-label={t("undo")}
        disabled={pending || draft.commandCount === 0}
        onClick={() => void run(() => undoAction(productId), true)}
      >
        <Icon name="undo" />
      </Button>
      <Button
        variant="ghost"
        size={size}
        aria-label={t("redo")}
        disabled={pending || draft.redoCount === 0}
        onClick={() => void run(() => redoAction(productId), true)}
      >
        <Icon name="redo" />
      </Button>
      <DiscardDraft
        draft={draft}
        published={base}
        pending={pending}
        size={size}
        onDiscard={async () => {
          if (!(await run(() => discardDraftAction(productId)))) return;
          setChosen(null);
          router.refresh();
        }}
      />
    </>
  );

  return (
    <StudioContext.Provider
      value={{
        productId,
        draft,
        canEdit,
        apply,
        pending,
        refused,
        openTab: (tab) => router.push(`/app/products/${productId}?tab=${tab}`),
      }}
    >
      <ModelFrame
        productId={productId}
        code={code}
        view="map"
        shape={shape}
        onShape={reshape}
        title={t("crumb")}
        detail={`${code} · ${mark?.text.toLowerCase()} ${counted ? ` · ${counted}` : ""}`}
        state={
          <>
            {status}
            <span className="truncate text-label font-regular text-muted-foreground">{counted}</span>
          </>
        }
        actions={
          canEdit ? (
            <>
              {back("icon")}
              {review}
            </>
          ) : (
            review
          )
        }
        verdict={{
          model,
          diagnostics: draft.diagnostics,
          onOpen: (ref) => {
            if (phone) {
              if (canEdit) setEditing({ kind: ref.kind, id: ref.id });
              return;
            }
            // What the engine points at is shown where it stands: on the map.
            if (shape === "list") reshape("map");
            show(ref);
          },
        }}
        foot={
          <>
            <span>
              {t("totals", {
                rules: model.rules.length,
                constraints: model.constraints.length,
                formulas: model.formulas.length,
              })}
            </span>
            <span className="flex-1" />
            <span>
              {base && draft.unchangedFrom === null ? `v${base} → ` : ""}
              {mark?.text.toLowerCase()}
            </span>
          </>
        }
      >
        {phone ? (
          <ElementList
            graph={graph}
            model={model}
            words={words}
            marks={marks}
            status={status}
            alert={alert}
            onOpen={canEdit ? (ref) => setEditing({ kind: ref.kind, id: ref.id }) : undefined}
            onAdd={add}
            back={canEdit ? back("touch") : null}
            review={review}
          />
        ) : shape === "list" ? (
          <div className="flex min-h-0 flex-1 max-md:hidden">
            <div className="flex min-w-0 flex-1 flex-col gap-4 overflow-y-auto p-4">
              {alert}
              {canEdit ? null : (
                <Alert>
                  <AlertDescription>{ts("readOnly")}</AlertDescription>
                </Alert>
              )}
              <ElementTables />
            </div>
            <Inspector
              graph={graph}
              model={model}
              priceLists={draft.document.priceLists}
              words={words}
              marks={marks}
              diagnostics={draft.diagnostics}
              selected={null}
              onSelect={(ref) => {
                // What the engine points at is shown where it stands: on the map.
                reshape("map");
                show(ref);
              }}
              pending={pending}
            />
          </div>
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
                <div className="flex h-full">
                  <Empty>
                    <EmptyHeader>
                      <EmptyTitle>{t("emptyTitle")}</EmptyTitle>
                      <EmptyDescription>{t(canEdit ? "emptyText" : "emptyRead")}</EmptyDescription>
                    </EmptyHeader>
                  </Empty>
                </div>
              ) : (
                <Flow
                  nodes={nodes}
                  edges={edges}
                  titles={titles}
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
                  onLink={
                    canEdit
                      ? (from, to) => {
                          const [a, b] = [from, to].map((end) =>
                            refOf(model, end.row ? `attribute:${end.row}` : end.node),
                          );
                          if (a && b) connect(a, b);
                        }
                      : undefined
                  }
                  labels={{
                    map: t("mapLabel", { product: model.label }),
                    zoomIn: t("zoomIn"),
                    zoomOut: t("zoomOut"),
                    fit: t("fit"),
                    overview: t("overview"),
                  }}
                />
              )}
              {alert ? <div className="absolute inset-x-4 top-16 z-10">{alert}</div> : null}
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
              onLink={canEdit ? setLinkFrom : undefined}
              onDuplicate={canEdit ? (ref) => void duplicate(ref) : undefined}
              pending={pending}
            />
          </div>
        )}
        {linkFrom ? (
          <LinkTargetDialog from={linkFrom} onClose={() => setLinkFrom(null)} onPick={(to) => connect(linkFrom, to)} />
        ) : null}
        {linking ? (
          <LinkDialog
            link={linking}
            onClose={() => {
              setRefused(null);
              setLinking(null);
            }}
            onSaved={(ref) => {
              setLinking(null);
              setChosen(ref);
            }}
          />
        ) : null}
        {editing ? (
          <ElementDialog
            target={editing}
            onClose={() => setEditing(null)}
            onSaved={(ref) => {
              setEditing(null);
              setChosen(ref);
              // Brought into sight: a new one may stand anywhere on the map.
              const node = nodeKeyOf(modelGraph(latest.current.document.model), ref);
              if (node && !linkedOnly) setFocus({ node });
            }}
          />
        ) : null}
      </ModelFrame>
    </StudioContext.Provider>
  );
}
