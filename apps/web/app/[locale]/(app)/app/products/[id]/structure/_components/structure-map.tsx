"use client";

import type { DraftView } from "@cpq-platform/services";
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
  FlowPill,
} from "@cpq-platform/ui/components/flow";
import { Icon } from "@cpq-platform/ui/components/icon";
import { Item, ItemActions, ItemContent, ItemDescription, ItemTitle } from "@cpq-platform/ui/components/item";
import { Separator } from "@cpq-platform/ui/components/separator";
import { useSidebar } from "@cpq-platform/ui/components/sidebar";
import { useIsMobile } from "@cpq-platform/ui/hooks/use-mobile";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { FramePage } from "@/components/app/app-frame";
import { Link, useRouter } from "@/i18n/navigation";
import { type ElementRef, keyOf, LOOSE } from "@/lib/model/graph";
import { moduleKey, PRODUCT, type Shared, sharedKey, structureGraph, structureOf } from "@/lib/model/structure";
import { applyCommandAction } from "../../../actions";
import { GraphViews } from "../../_components/graph-views";
import { StudioContext } from "../../_components/studio-context";
import { type EditTarget, ElementDialog } from "../../editor/_components/element-dialog";
import { kindIcon } from "../../editor/_components/element-node";
import { useModelWords } from "../../editor/_components/use-model-words";

/** Wireframe D39: the product, its modules and what they provide to one another, as the model's own logic ties them. */
export function StructureMap({
  productId,
  code,
  base,
  initialDraft,
  canEdit,
}: {
  productId: string;
  code: string;
  /** The published version the draft starts from; null before the first one. */
  base: number | null;
  initialDraft: DraftView;
  canEdit: boolean;
}) {
  const t = useTranslations("Structure");
  const tm = useTranslations("Map");
  const ts = useTranslations("Studio");
  const router = useRouter();
  const phone = useIsMobile();
  const [draft, setDraft] = useState(initialDraft);
  const [chosen, setChosen] = useState<string | null>(null);
  const [focus, setFocus] = useState<{ node: string } | null>(null);
  const [editing, setEditing] = useState<EditTarget | null>(null);
  const [refused, setRefused] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const model = draft.document.model;
  const words = useModelWords(model);
  const structure = useMemo(() => structureOf(model), [model]);
  const graph = useMemo(() => structureGraph(structure), [structure]);
  const { modules, shared } = structure;

  const apply = (command: unknown) =>
    new Promise<boolean>((resolve) => {
      startTransition(async () => {
        const r = await applyCommandAction(productId, command);
        if (r.ok) setDraft(r.data);
        setRefused(r.ok ? null : r.message);
        resolve(r.ok);
      });
    });

  const select = useCallback((key: string) => setChosen((now) => (now === key ? null : key)), []);
  const go = (key: string) => {
    setChosen(key);
    setFocus({ node: key });
  };
  const moduleName = useCallback(
    (id: string) => (id === LOOSE ? tm("loose") : (modules.find((m) => m.id === id)?.label ?? id)),
    [modules, tm],
  );

  const { nodes, edges } = useMemo(() => {
    const around = graph.edges.filter((e) => e.source === chosen || e.target === chosen);
    const near = new Set([chosen, ...around.flatMap((e) => [e.source, e.target])]);
    const uncovered = new Set(shared.filter((s) => s.provider === null).map((s) => sharedKey(s.id)));
    const items: FlowNodeItem[] = graph.nodes.map((n) => {
      const common = {
        selected: chosen === n.key,
        dim: chosen !== null && !near.has(n.key),
        onSelect: () => select(n.key),
      };
      const module = modules.find((m) => m.id === n.id);
      const missing = module?.requires.some((id) => uncovered.has(sharedKey(id)));
      return {
        id: n.key,
        x: n.x,
        y: n.y,
        width: n.width,
        height: n.height,
        marked: chosen === n.key,
        children:
          n.kind === "shared" ? (
            <FlowPill
              icon={kindIcon.attribute}
              title={words.name(n.id)}
              state={uncovered.has(n.key) ? "error" : undefined}
              {...common}
            />
          ) : n.kind === "product" ? (
            <FlowNode icon="layers" kind={t("product")} title={model.label} lines={1} {...common}>
              <FlowNodeRow label={tm("kinds.module")}>{model.modules.length}</FlowNodeRow>
              <FlowNodeRow label={t("shared")}>{shared.length}</FlowNodeRow>
            </FlowNode>
          ) : (
            <FlowNode
              icon={kindIcon.module}
              kind={tm("kind.module")}
              title={moduleName(n.id)}
              lines={1}
              state={missing ? "error" : undefined}
              status={missing ? <Badge variant="destructive">{t("uncovered")}</Badge> : null}
              {...common}
            >
              <FlowNodeRow label={tm("attributes")}>{module?.attributes}</FlowNodeRow>
              <FlowNodeRow label={t("optional")}>{tm(module?.toggle ? "yes" : "no")}</FlowNodeRow>
            </FlowNode>
          ),
      };
    });
    const lines: FlowEdgeItem[] = graph.edges.map((e) => ({
      id: e.id,
      from: { node: e.source },
      to: { node: e.target },
      route: e.route,
      dashed: e.kind === "requires",
      state: uncovered.has(e.target)
        ? "error"
        : chosen === null
          ? "default"
          : e.source === chosen || e.target === chosen
            ? "active"
            : "dim",
    }));
    return { nodes: items, edges: lines };
  }, [graph, chosen, modules, shared, model, words, moduleName, select, t, tm]);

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

  const uncovered = shared.filter((s) => s.provider === null);
  const add = () => setEditing({ kind: "module" });
  const editorOf = (ref: ElementRef) => `/app/products/${productId}/editor?el=${keyOf(ref)}`;
  const eyebrow = (text: string) => (
    <span className="font-mono text-mono-label text-muted-foreground uppercase">{text}</span>
  );
  const alert = refused ? (
    <Alert variant="destructive">
      <AlertDescription>{ts("error", { message: refused })}</AlertDescription>
    </Alert>
  ) : null;
  const dialog = editing ? (
    <ElementDialog
      target={editing}
      onClose={() => setEditing(null)}
      onSaved={(ref) => {
        setEditing(null);
        go(moduleKey(ref.id));
      }}
    />
  ) : null;
  const empty = (
    <Empty className="h-full">
      <EmptyHeader>
        <EmptyTitle>{t("emptyTitle")}</EmptyTitle>
        <EmptyDescription>{t(canEdit ? "emptyText" : "emptyRead")}</EmptyDescription>
      </EmptyHeader>
      {canEdit && !phone ? (
        <EmptyContent>
          <Button variant="outline" onClick={add}>
            <Icon name="plus" />
            {t("add")}
          </Button>
        </EmptyContent>
      ) : null}
    </Empty>
  );
  const frame = (
    <FramePage
      crumb={[{ label: code, href: `/app/products/${productId}` }, t("crumb")]}
      title={t("crumb")}
      detail={`${code} · ${ts("draftBadge", { number: draft.number }).toLowerCase()}`}
      back={`/app/products/${productId}/editor`}
      wide
    />
  );
  const studio = {
    productId,
    draft,
    canEdit,
    apply,
    pending,
    openTab: (tab: string) => router.push(`/app/products/${productId}?tab=${tab}`),
  };

  if (phone)
    return (
      <StudioContext.Provider value={studio}>
        {frame}
        <main className="flex flex-1 flex-col gap-3.5 p-4">
          {alert}
          {modules.length ? null : empty}
          {modules.map((m) => {
            const open = canEdit && m.id !== LOOSE ? () => setEditing({ kind: "module", id: m.id }) : undefined;
            return (
              <Item
                key={m.id}
                variant="card"
                size="entry"
                nowrap
                render={open ? <button type="button" onClick={open} /> : undefined}
              >
                <ItemContent>
                  <ItemTitle>{moduleName(m.id)}</ItemTitle>
                  <ItemDescription size="detail">
                    {t("attributeCount", { count: m.attributes })}
                    {m.toggle ? ` · ${tm("optional")}` : ""}
                  </ItemDescription>
                </ItemContent>
                <ItemActions>
                  {m.provides.length ? (
                    <Badge variant="neutral">{t("provides", { count: m.provides.length })}</Badge>
                  ) : null}
                  {m.requires.length ? (
                    <Badge variant="neutral">{t("requires", { count: m.requires.length })}</Badge>
                  ) : null}
                </ItemActions>
              </Item>
            );
          })}
          {shared.length ? eyebrow(t("shared")) : null}
          {shared.map((s) => (
            <Item key={s.id} variant="card" size="entry" nowrap>
              <ItemContent>
                <ItemTitle>{words.name(s.id)}</ItemTitle>
                <ItemDescription size="detail">
                  {[s.provider === null ? t("nobody") : moduleName(s.provider), s.requirers.map(moduleName).join(", ")]
                    .filter(Boolean)
                    .join(" → ")}
                </ItemDescription>
              </ItemContent>
              <ItemActions>
                <Badge variant={s.provider === null ? "destructive" : "success"}>
                  {t(s.provider === null ? "uncovered" : "covered")}
                </Badge>
              </ItemActions>
            </Item>
          ))}
          {canEdit ? (
            <div className="sticky bottom-0 -mx-4 mt-auto -mb-4 flex border-t border-border bg-background px-4 pt-3 pb-7">
              <Button size="bar" disabled={pending} onClick={add}>
                {t("add")}
              </Button>
            </div>
          ) : null}
          {dialog}
        </main>
      </StudioContext.Provider>
    );

  const links = (term: string, list: { key: string; name: string }[]) => (
    <DescriptionItem term={term} mono={false}>
      {list.length ? (
        <span className="flex flex-col items-end gap-1">
          {list.map((x) => (
            <Button key={x.key} variant="link" size="inline" onClick={() => go(x.key)}>
              {x.name}
            </Button>
          ))}
        </span>
      ) : (
        t("none")
      )}
    </DescriptionItem>
  );
  const asShared = (id: string) => ({ key: sharedKey(id), name: words.name(id) });
  const asModule = (id: string) => ({ key: moduleKey(id), name: moduleName(id) });
  const module = modules.find((m) => moduleKey(m.id) === chosen);
  const tie = shared.find((s) => sharedKey(s.id) === chosen);
  const uncoveredAlert = (s: Shared) => (
    <Alert key={s.id} variant="destructive" appearance="soft">
      <Icon name="circle-alert" />
      <AlertTitle>{t("uncoveredTitle", { name: s.id })}</AlertTitle>
      <AlertDescription>{t("uncoveredText")}</AlertDescription>
    </Alert>
  );

  return (
    <StudioContext.Provider value={studio}>
      {frame}
      <main className="flex min-h-0 flex-1 flex-col">
        <div className="flex h-14 flex-none items-center gap-2.5 border-b border-border px-4">
          <Badge variant="warning">{ts("draftBadge", { number: draft.number })}</Badge>
          <span className="text-label">{t("title")}</span>
          <span className="flex-1" />
          <GraphViews productId={productId} view="structure" compare={base !== null} />
          {canEdit ? (
            <>
              <Separator orientation="vertical" className="h-5 data-[orientation=vertical]:self-center" />
              <Button disabled={pending} onClick={add}>
                <Icon name="plus" />
                {t("add")}
              </Button>
            </>
          ) : null}
        </div>
        <div className="flex min-h-0 flex-1">
          <div className="relative min-w-0 flex-1">
            {modules.length ? (
              <Flow
                nodes={nodes}
                edges={edges}
                focus={focus}
                onClear={() => setChosen(null)}
                legend={
                  <FlowLegend items={[{ label: t("legendProvides") }, { label: t("legendRequires"), dashed: true }]} />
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
              empty
            )}
            {alert ? <div className="absolute inset-x-4 top-4 z-10">{alert}</div> : null}
          </div>
          <FlowPanel
            label={t("panel")}
            labels={{ open: tm("panelOpen"), close: tm("panelClose") }}
            chosen={chosen === PRODUCT ? null : chosen}
          >
            {tie ? (
              <>
                {eyebrow(`${tm("kind.attribute")} · ${words.name(tie.id)}`)}
                {tie.provider === null ? uncoveredAlert(tie) : null}
                <DescriptionList>
                  {links(t("providedBy"), tie.provider === null ? [] : [asModule(tie.provider)])}
                  {links(t("requiredBy"), tie.requirers.map(asModule))}
                </DescriptionList>
                {eyebrow(t("because"))}
                {tie.by.map((ref) => (
                  <Item key={keyOf(ref)} variant="card" size="entry" nowrap render={<Link href={editorOf(ref)} />}>
                    <ItemContent>
                      <ItemDescription size="code">{ref.id}</ItemDescription>
                      <ItemDescription size="detail">{words.title(ref)}</ItemDescription>
                    </ItemContent>
                  </Item>
                ))}
              </>
            ) : module ? (
              <>
                {eyebrow(`${tm("kind.module")} · ${moduleName(module.id)}`)}
                {uncovered.filter((s) => s.requirers.includes(module.id)).map(uncoveredAlert)}
                <DescriptionList>
                  <DescriptionItem term={tm("attributes")}>{module.attributes}</DescriptionItem>
                  <DescriptionItem term={tm("toggledBy")} mono={false}>
                    {module.toggle ? words.name(module.toggle) : tm("alwaysOn")}
                  </DescriptionItem>
                  {links(t("providesWhat"), module.provides.map(asShared))}
                  {links(t("requiresWhat"), module.requires.map(asShared))}
                </DescriptionList>
                {module.id === LOOSE ? null : (
                  <span className="flex flex-wrap gap-2">
                    {canEdit ? (
                      <Button variant="outline" onClick={() => setEditing({ kind: "module", id: module.id })}>
                        <Icon name="pencil" />
                        {tm("edit")}
                      </Button>
                    ) : null}
                    <Link
                      className={buttonClass({ variant: "outline" })}
                      href={editorOf({ kind: "module", id: module.id })}
                    >
                      {t("openInEditor")}
                    </Link>
                  </span>
                )}
              </>
            ) : (
              <>
                {eyebrow(t("panel"))}
                {uncovered.map(uncoveredAlert)}
                <p className="m-0 text-label font-regular text-muted-foreground">{t("hint")}</p>
              </>
            )}
          </FlowPanel>
        </div>
        <div className="flex h-8.5 flex-none items-center gap-4.5 border-t border-border px-4 font-mono text-caption text-muted-foreground">
          <span className={uncovered.length ? "text-destructive" : "text-success"}>
            ● {uncovered.length ? t("uncoveredCount", { count: uncovered.length }) : t("allCovered")}
          </span>
          <span>{t("totals", { modules: model.modules.length, shared: shared.length })}</span>
        </div>
        {dialog}
      </main>
    </StudioContext.Provider>
  );
}
