"use client";

import { type DraftDocument, textIn, type VersionChange, type VersionDiff } from "@cpq-platform/engine";
import type { ChangeFacts, DraftView, VersionImpact } from "@cpq-platform/services";
import { Alert, AlertAction, AlertDescription, AlertTitle } from "@cpq-platform/ui/components/alert";
import { Badge } from "@cpq-platform/ui/components/badge";
import { Button, buttonClass } from "@cpq-platform/ui/components/button";
import { DescriptionItem, DescriptionList } from "@cpq-platform/ui/components/description-list";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@cpq-platform/ui/components/empty";
import { Field, FieldLabel } from "@cpq-platform/ui/components/field";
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
import { NativeSelect, NativeSelectOption } from "@cpq-platform/ui/components/native-select";
import { Switch } from "@cpq-platform/ui/components/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@cpq-platform/ui/components/table";
import { useIsMobile } from "@cpq-platform/ui/hooks/use-mobile";
import { useLocale, useTranslations } from "next-intl";
import { useCallback, useMemo, useState, useTransition } from "react";
import { Link, useRouter } from "@/i18n/navigation";
import { type Change, changeOfNode, difference, diffGraph, offMap } from "@/lib/model/diff-graph";
import {
  type Attribute,
  type ElementKind,
  type ElementRef,
  edgesAround,
  type GraphNode,
  keyOf,
  LOOSE,
  NODE,
  nodeKeyOf,
  nodeKeysOf,
  placeOf,
  sameElement,
} from "@/lib/model/graph";
import { MapOrList } from "../../../_components/graph-views";
import { titlesOf } from "../../../_components/map-titles";
import { ModelFrame } from "../../../_components/model-frame";
import { type ReviewRights, ReviewSteps } from "../../../_components/review-steps";
import { kindIcon, kindTone } from "../../../editor/_components/element-node";
import { type ModelWords, type Rule, useModelWords } from "../../../editor/_components/use-model-words";

/** The draft's place among the versions, in the address too. */
export const DRAFT = "draft";
export interface Side {
  id: string;
  draft: boolean;
  number: number;
  sha: string | null;
}

type Value = Record<string, unknown>;
const variants = { added: "success", modified: "warning", removed: "destructive" } as const;
const signs = { added: "+", modified: "~", removed: "−" } as const;
const EMPTY: DraftDocument["model"]["attributes"] = [];

/** Wireframe D40: what a version adds, changes and takes away, where it stands in the model. */
export function CompareGraph({
  productId,
  code,
  options,
  from,
  to,
  before,
  after,
  diff,
  impact,
  facts,
  changesOnly,
  review,
}: {
  productId: string;
  code: string;
  options: Side[];
  /** null: the first version, compared with an empty model. */
  from: Side | null;
  to: Side;
  before: DraftDocument | null;
  after: DraftDocument;
  diff: VersionDiff;
  impact: VersionImpact | null;
  facts: ChangeFacts;
  changesOnly: boolean;
  /** Where the draft stands and who may move it on; null between two published versions. */
  review: { draft: DraftView; permissions: ReviewRights; userId: string; nextNumber: number } | null;
}) {
  const t = useTranslations("Compare");
  const tm = useTranslations("Map");
  const ts = useTranslations("Studio");
  const locale = useLocale();
  const router = useRouter();
  const phone = useIsMobile();
  const [pending, startTransition] = useTransition();
  const [refused, setRefused] = useState<string | null>(null);
  const [only, setOnly] = useState(changesOnly);
  const [chosen, setChosen] = useState<ElementRef | null>(null);
  const [focus, setFocus] = useState<{ node: string } | null>(null);
  const graph = useMemo(
    () => diffGraph(before?.model ?? null, after.model, diff.changes, only),
    [before, after, diff, only],
  );
  const words = useModelWords(graph.model);
  // What was is said in the words of its time: an option since taken away still has its name.
  const wordsBefore = useModelWords(before?.model ?? { ...after.model, attributes: EMPTY });
  const other = offMap(diff.changes);
  const selected = chosen && nodeKeyOf(graph, chosen) ? chosen : null;

  const name = (side: Side | null) =>
    side ? (side.draft ? ts("draftBadge", { number: side.number }) : `v${side.number}`) : t("empty");
  const option = (side: Side) => (side.sha ? `v${side.number} · ${side.sha}` : name(side));
  const go = (next: { from?: string; to?: string; view?: "list" }) => {
    const q = new URLSearchParams(next.view ? {} : { view: "graph" });
    const f = next.from ?? (next.to ? undefined : from?.id);
    const target = next.to ?? to.id;
    if (f) q.set("from", f);
    // The list compares published versions only.
    if (!next.view || target !== DRAFT) q.set("to", target);
    if (only && !next.view) q.set("only", "changes");
    router.push(`/app/products/${productId}/versions/compare?${q}`);
  };

  const said = useCallback((change: Change, kind: string) => t(`change.${change}`, { kind }), [t]);
  const fields = useFields(words, wordsBefore);
  const show = (ref: ElementRef) => {
    setChosen(ref);
    const node = nodeKeyOf(graph, ref);
    if (node) setFocus({ node });
  };

  const { nodes, edges, titles } = useMemo(() => {
    const around = selected ? edgesAround(graph, selected) : [];
    const lit = new Set(around.map((e) => e.id));
    const homes = new Set(selected ? nodeKeysOf(graph, selected) : []);
    const ends = around.map((e) => placeOf(graph, e));
    const near = new Set([...homes, ...ends.flatMap((e) => [e.from.node, e.to.node])]);
    const choose = (ref: ElementRef) => setChosen((now) => (sameElement(now, ref) ? null : ref));
    const row = (n: GraphNode) => {
      const c = graph.changes.get(keyOf(n));
      const first = c?.change === "modified" ? c.fields?.find((f) => f !== "label") : undefined;
      if (c && first) {
        const [a, b] = fields.pair(c, first);
        return (
          <FlowNodeRow label={fields.name(c.kind, first)} change="modified">
            {difference(a, b).join(" → ")}
          </FlowNodeRow>
        );
      }
      const rule = n.kind === "rule" ? graph.model.rules.find((r) => r.id === n.id) : undefined;
      if (rule) return <FlowNodeRow label={tm("priority")}>{rule.priority}</FlowNodeRow>;
      const constraint = n.kind === "constraint" ? graph.model.constraints.find((x) => x.id === n.id) : undefined;
      if (constraint) return <FlowNodeRow label={tm("effect")}>{tm(`severity.${constraint.severity}`)}</FlowNodeRow>;
      const formula = c && n.kind === "formula" ? graph.model.formulas.find((f) => f.id === n.id) : undefined;
      return formula ? <FlowNodeRow label={tm("expression")}>{words.expr(formula.expr)}</FlowNodeRow> : null;
    };
    const items: FlowNodeItem[] = graph.nodes.map((n) => {
      const ref: ElementRef = { kind: n.kind, id: n.id };
      const change = changeOfNode(graph, n);
      return {
        id: n.key,
        x: n.x,
        y: n.y,
        width: NODE.width,
        height: n.height,
        marked: homes.has(n.key),
        children: (
          <FlowNode
            icon={kindIcon[n.kind]}
            tone={kindTone[n.kind]}
            kind={n.kind === "module" ? tm("kind.module") : `${tm(`kind.${n.kind}`)} · ${n.id}`}
            title={words.title(ref)}
            lines={n.kind === "rule" || n.kind === "constraint" ? 2 : 1}
            change={change}
            status={change ? <Badge variant={variants[change]}>{said(change, n.kind)}</Badge> : null}
            selected={sameElement(selected, ref)}
            dim={selected !== null && !near.has(n.key)}
            onSelect={() => choose(ref)}
          >
            {n.attributes.map((a) => {
              const own: ElementRef = { kind: "attribute", id: a.id };
              const c = graph.changes.get(keyOf(own));
              const limit =
                c?.fields?.length === 1 && (c.fields[0] === "min" || c.fields[0] === "max") ? c.fields[0] : null;
              // One limit that moved says it alone: «6.000 → 7.000».
              const [was, is] =
                c?.change === "modified"
                  ? limit
                    ? fields.pair(c, limit)
                    : [wordsBefore.values(c.before as Attribute), words.values(a)]
                  : [null, words.values(a)];
              return (
                <FlowNodeRow
                  key={a.id}
                  id={a.id}
                  label={a.label ?? a.id}
                  change={c?.change}
                  selected={sameElement(selected, own)}
                  onSelect={() => choose(own)}
                >
                  {was === null ? is : was === is ? said("modified", "attribute") : `${was} → ${is}`}
                </FlowNodeRow>
              );
            })}
            {row(n)}
          </FlowNode>
        ),
      };
    });
    const lines: FlowEdgeItem[] = graph.edges.map((e) => {
      const link = graph.links.get(e.id);
      return {
        ...placeOf(graph, e),
        // Here the dashes are what went away, as the legend says.
        dashed: link === "removed",
        label: (link === "removed" ? wordsBefore : words).link(e),
        quietLabel: graph.crowded && !lit.has(e.id),
        state: selected && !lit.has(e.id) ? "dim" : (link ?? (selected ? "active" : "default")),
      };
    });
    return { nodes: items, edges: lines, titles: titlesOf(graph.titles, words, NODE.width) };
  }, [graph, selected, words, wordsBefore, fields, tm, said]);

  const refOf = (c: VersionChange): ElementRef => ({ kind: c.kind as ElementKind, id: c.id });
  const titleOf = (c: VersionChange) => {
    if (graph.changes.has(c.key)) return c.kind === "rule" || c.kind === "constraint" ? c.id : words.title(refOf(c));
    if (c.kind === "visual") return t("group.visual");
    const label = ((c.after ?? c.before) as Value | null)?.label;
    return typeof label === "string" ? label : c.id;
  };
  /** One change in a line: from what to what, or what kind of thing came or went. */
  const lineOf = (c: VersionChange) => {
    if (c.kind === "priceRule" && c.fields?.includes("amount")) {
      const currency = after.priceLists.find((l) => l.id === c.priceList)?.currency ?? "EUR";
      const money = new Intl.NumberFormat(locale, { style: "currency", currency, useGrouping: "always" });
      const amount = (v: unknown) => money.format(Number((v as Value).amount) / 100);
      return `${amount(c.before)} → ${amount(c.after)}`;
    }
    const first = c.fields?.[0];
    if (c.change !== "modified" || !first || !["module", "attribute", "formula", "rule", "constraint"].includes(c.kind))
      return t(`kindOf.${c.kind}`);
    if (c.kind === "attribute") {
      const was = wordsBefore.values(c.before as Attribute);
      const is = words.values(c.after as Attribute);
      if (was !== is) return `${was} → ${is}`;
    }
    const [a, b] = fields.pair(c, first);
    return `${fields.name(c.kind, first)}: ${difference(a, b).join(" → ")}`;
  };
  const counts = (["added", "modified", "removed"] as const).map((change) => (
    <DescriptionItem key={change} term={t(`count.${change}`)}>
      {diff.counts[change]}
    </DescriptionItem>
  ));
  const change = selected ? graph.changes.get(keyOf(selected)) : undefined;
  const author = change ? facts.authors[change.key] : undefined;
  const day = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeZone: "Europe/Rome" });
  const eyebrow = (text: string) => (
    <span className="font-mono text-mono-label text-muted-foreground uppercase">{text}</span>
  );

  const steps = review ? (
    <ReviewSteps
      productId={productId}
      {...review}
      pending={pending}
      run={(fn) =>
        startTransition(async () => {
          const r = await fn();
          setRefused(r.ok ? null : r.message);
          if (r.ok) router.refresh();
        })
      }
      onPublished={() => router.refresh()}
      size={phone ? "bar" : undefined}
    />
  ) : null;
  const alert = refused ? (
    <Alert variant="destructive">
      <AlertDescription>{ts("error", { message: refused })}</AlertDescription>
    </Alert>
  ) : null;

  return (
    <ModelFrame
      productId={productId}
      code={code}
      view="compare"
      title={t(to.draft ? "crumbDraft" : "crumb")}
      via={to.draft ? undefined : { label: t("crumbVersions"), href: `/app/products/${productId}/versions` }}
      detail={`${name(from)} → ${name(to)}`}
      tools={
        <>
          <NativeSelect
            aria-label={t("from")}
            mono
            className="w-45"
            value={from?.id ?? ""}
            onChange={(e) => go({ from: e.target.value })}
          >
            {from ? null : <NativeSelectOption value="">{t("empty")}</NativeSelectOption>}
            {options
              .filter((o) => !o.draft && o.id !== to.id)
              .map((o) => (
                <NativeSelectOption key={o.id} value={o.id}>
                  {option(o)}
                </NativeSelectOption>
              ))}
          </NativeSelect>
          <Icon name="chevron-right" tone="muted" />
          <NativeSelect
            aria-label={t("to")}
            mono
            className="w-45"
            value={to.id}
            onChange={(e) => go({ to: e.target.value })}
          >
            {options.map((o) => (
              <NativeSelectOption key={o.id} value={o.id}>
                {option(o)}
              </NativeSelectOption>
            ))}
          </NativeSelect>
          {/* The list compares published versions only. */}
          {to.draft ? null : <MapOrList view="map" onChange={() => go({ view: "list" })} />}
          <Field orientation="horizontal" className="w-auto">
            <FieldLabel htmlFor="changes-only">{t("changesOnly")}</FieldLabel>
            <Switch id="changes-only" checked={only} onCheckedChange={setOnly} />
          </Field>
        </>
      }
      state={
        review ? (
          <Badge
            variant={
              review.draft.status === "in_review" ? "info" : review.draft.status === "approved" ? "success" : "warning"
            }
          >
            {review.draft.status === "editing"
              ? ts("draftBadge", { number: review.draft.number })
              : ts(`status.${review.draft.status}`)}
          </Badge>
        ) : undefined
      }
      actions={steps}
      foot={
        <>
          <span className="text-success">+{diff.counts.added}</span>
          <span className="text-warning">~{diff.counts.modified}</span>
          <span className="text-destructive">−{diff.counts.removed}</span>
          <span>
            {[name(from), from?.sha].filter(Boolean).join(" ")} → {[name(to), to.sha].filter(Boolean).join(" ")}
          </span>
        </>
      }
    >
      <div className="flex min-h-0 flex-1 max-md:hidden">
        <div className="relative min-w-0 flex-1">
          {graph.nodes.length ? (
            <Flow
              nodes={nodes}
              edges={edges}
              titles={titles}
              focus={focus}
              view={only ? "changes" : "all"}
              onClear={() => setChosen(null)}
              legend={
                <FlowLegend
                  items={[
                    { label: said("added", "module"), change: "added" },
                    { label: said("modified", "module"), change: "modified" },
                    { label: said("removed", "module"), change: "removed", dashed: true },
                  ]}
                />
              }
              labels={{
                map: t("mapLabel", { from: name(from), to: name(to) }),
                zoomIn: tm("zoomIn"),
                zoomOut: tm("zoomOut"),
                fit: tm("fit"),
                overview: tm("overview"),
              }}
            />
          ) : (
            <div className="flex h-full">
              <Empty>
                <EmptyHeader>
                  <EmptyTitle>{t("noneOnMapTitle")}</EmptyTitle>
                  <EmptyDescription>{t(diff.changes.length ? "noneOnMap" : "none")}</EmptyDescription>
                </EmptyHeader>
              </Empty>
            </div>
          )}
          {alert ? <div className="absolute inset-x-4 top-16 z-10">{alert}</div> : null}
        </div>
        <FlowPanel
          label={t("changes")}
          labels={{ open: tm("panelOpen"), close: tm("panelClose") }}
          chosen={selected && keyOf(selected)}
        >
          {selected ? (
            <>
              {eyebrow(
                [
                  selected.id === LOOSE ? tm("kind.module") : selected.id,
                  change ? said(change.change, selected.kind) : t("unchanged"),
                ].join(" · "),
              )}
              <strong className="text-lead font-medium">{words.title(selected)}</strong>
              {change ? (
                <div className="flex-none">
                  <Table density="snug">
                    <TableHeader>
                      <TableRow>
                        <TableHead>{t("field.name")}</TableHead>
                        {change.change === "added" ? null : <TableHead>{name(from)}</TableHead>}
                        {change.change === "removed" ? null : <TableHead>{name(to)}</TableHead>}
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {fields.of(change).map((f) => {
                        const [a, b] = fields.pair(change, f);
                        return (
                          <TableRow key={f}>
                            <TableCell>{fields.name(change.kind, f)}</TableCell>
                            {change.change === "added" ? null : (
                              <TableCell mono>
                                <del className="text-destructive">{a}</del>
                              </TableCell>
                            )}
                            {change.change === "removed" ? null : (
                              <TableCell mono>
                                <ins className="text-success no-underline">{b}</ins>
                              </TableCell>
                            )}
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>
              ) : null}
            </>
          ) : diff.changes.length ? (
            <>
              {eyebrow(t("changes"))}
              <DescriptionList>
                {diff.changes
                  .filter((c) => graph.changes.has(c.key))
                  .map((c) => (
                    <DescriptionItem
                      key={c.key}
                      mono={false}
                      term={
                        <Button variant="link" size="inline" onClick={() => show(refOf(c))}>
                          {titleOf(c)}
                        </Button>
                      }
                    >
                      <Badge variant={variants[c.change]}>{said(c.change, c.kind)}</Badge>
                    </DescriptionItem>
                  ))}
              </DescriptionList>
              {other.length ? (
                <>
                  {eyebrow(t("offMap"))}
                  <DescriptionList>
                    {other.map((c) => (
                      <DescriptionItem
                        key={c.key}
                        term={c.kind === "priceRule" ? `${titleOf(c)} · ${lineOf(c)}` : titleOf(c)}
                        mono={false}
                      >
                        <Badge variant={variants[c.change]}>{said(c.change, c.kind)}</Badge>
                      </DescriptionItem>
                    ))}
                  </DescriptionList>
                </>
              ) : null}
            </>
          ) : null}
          {author || facts.note ? (
            <DescriptionList>
              {author ? (
                <DescriptionItem term={t("author")} mono={false}>
                  {[author.by ?? "—", day.format(author.at)].join(" · ")}
                  {author.channel === "eve" ? <Badge variant="ai">{t("byEve")}</Badge> : null}
                </DescriptionItem>
              ) : null}
              {facts.note ? (
                <DescriptionItem term={t("note")} mono={false}>
                  {facts.note}
                </DescriptionItem>
              ) : null}
            </DescriptionList>
          ) : null}
          {facts.tests.length ? (
            <Alert variant="warning" appearance="soft">
              <Icon name="triangle-alert" />
              <AlertTitle>{t("testsChange", { count: facts.tests.length })}</AlertTitle>
              <AlertDescription>
                {facts.tests.map((x) => t(x.passed ? "testPasses" : "testFails", { name: x.name })).join(" · ")}
              </AlertDescription>
              <AlertAction placement="below">
                <Link
                  className={buttonClass({ variant: "outline", size: "sm" })}
                  href={`/app/products/${productId}?tab=tests`}
                >
                  {t("openTests")}
                </Link>
              </AlertAction>
            </Alert>
          ) : null}
          {eyebrow(t("summary"))}
          <DescriptionList>{counts}</DescriptionList>
          {impact ? (
            <>
              {eyebrow(t("impact.title"))}
              <DescriptionList>
                <DescriptionItem term={t("impact.same")}>{impact.same}</DescriptionItem>
                <DescriptionItem term={t("impact.price")}>{impact.priceChanged}</DescriptionItem>
                <DescriptionItem term={t("impact.invalid")}>{impact.invalid}</DescriptionItem>
              </DescriptionList>
            </>
          ) : null}
        </FlowPanel>
      </div>
      <div className="flex flex-1 flex-col gap-3.5 p-4 md:hidden">
        {alert}
        <span className="flex gap-1.5">
          {(["added", "modified", "removed"] as const).map((c) => (
            <Badge key={c} variant={variants[c]}>
              {signs[c]}
              {diff.counts[c]}
              <span className="sr-only">{t(`count.${c}`)}</span>
            </Badge>
          ))}
        </span>
        {diff.changes.length ? null : <p className="m-0 text-label text-muted-foreground">{t("none")}</p>}
        {diff.changes.map((c) => (
          <Item key={c.key} variant="card" size="entry" nowrap>
            <ItemContent>
              <ItemTitle>{titleOf(c)}</ItemTitle>
              <ItemDescription size="detail">{lineOf(c)}</ItemDescription>
            </ItemContent>
            <ItemActions>
              <Badge variant={variants[c.change]}>{said(c.change, c.kind)}</Badge>
            </ItemActions>
          </Item>
        ))}
        {steps && phone ? (
          <div className="sticky bottom-0 -mx-4 mt-auto -mb-4 flex items-center gap-2 border-t border-border bg-background px-4 pt-3 pb-7">
            {steps}
          </div>
        ) : null}
      </div>
    </ModelFrame>
  );
}

/** An element's fields in a modeler's words, before and after. */
function useFields(words: ModelWords, wordsBefore: ModelWords) {
  const t = useTranslations("Compare");
  const tm = useTranslations("Map");
  const locale = useLocale();
  return useMemo(() => {
    const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 6, useGrouping: "always" });
    const text = (w: ModelWords, c: VersionChange, field: string, element: unknown): string => {
      const v = (element as Value | null)?.[field];
      if (v === undefined || v === null) return "—";
      if (field === "when" || field === "expr") {
        const expr = v as Rule["when"];
        return expr.k === "lit" && expr.v === true ? tm("always") : w.expr(expr);
      }
      if (field === "actions") return (v as Rule["actions"]).map(w.action).join(", ");
      if (field === "options") return (v as { id: string; label?: string }[]).map((o) => o.label ?? o.id).join(" · ");
      if (field === "message" || field === "label") return textIn(v as string, locale) ?? "—";
      if (field === "module") return w.title({ kind: "module", id: String(v) });
      if (field === "toggle") return w.name(String(v));
      if (field === "type") return tm(`types.${v as Attribute["type"]}`);
      if (field === "severity") return tm(`severity.${v as "hard" | "soft"}`);
      if (typeof v === "boolean") return tm(v ? "yes" : "no");
      if (typeof v === "number") return number.format(v);
      if (field === "default" && typeof v === "string") return w.option(c.id, v);
      return typeof v === "string" ? v : JSON.stringify(v);
    };
    const known = (key: string) => t.has(`field.${key}` as "field.name");
    return {
      /** The fields to tell: what changed, or all a new or removed element has to say. */
      of: (c: VersionChange) =>
        c.change === "modified"
          ? (c.fields ?? [])
          : Object.keys((c.after ?? c.before) as Value).filter((f) => f !== "id" && known(f)),
      name: (kind: string, field: string) => {
        if (field === "expr") return tm(kind === "constraint" ? "mustHold" : "expression");
        return known(field) ? t(`field.${field}` as "field.name") : field;
      },
      pair: (c: VersionChange, field: string): [string, string] => [
        text(wordsBefore, c, field, c.before),
        text(words, c, field, c.after),
      ],
    };
  }, [words, wordsBefore, locale, t, tm]);
}
