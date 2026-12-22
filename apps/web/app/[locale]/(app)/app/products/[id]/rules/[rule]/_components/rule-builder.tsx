"use client";

import { type Expr, refsOf, type Selections, textIn, withTextIn } from "@cpq-platform/engine";
import type { DraftView } from "@cpq-platform/services";
import { Alert, AlertDescription, AlertTitle } from "@cpq-platform/ui/components/alert";
import { Badge } from "@cpq-platform/ui/components/badge";
import { Button, buttonClass } from "@cpq-platform/ui/components/button";
import { CodeBlock, CodeBlockContent, CodeBlockLine } from "@cpq-platform/ui/components/code-block";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@cpq-platform/ui/components/empty";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@cpq-platform/ui/components/field";
import {
  Flow,
  type FlowEdgeItem,
  FlowJoint,
  FlowLegend,
  FlowNode,
  type FlowNodeItem,
  FlowNodeRow,
  FlowPanel,
  flowDrag,
} from "@cpq-platform/ui/components/flow";
import { Icon } from "@cpq-platform/ui/components/icon";
import { Input } from "@cpq-platform/ui/components/input";
import { Item, ItemActions, ItemContent, ItemTitle } from "@cpq-platform/ui/components/item";
import { NativeSelect, NativeSelectOption } from "@cpq-platform/ui/components/native-select";
import { ResponsiveDialog } from "@cpq-platform/ui/components/responsive-dialog";
import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@cpq-platform/ui/components/sidebar";
import { useIsMobile } from "@cpq-platform/ui/hooks/use-mobile";
import {
  ArrowRight02Icon,
  Cancel01Icon,
  FilterHorizontalIcon,
  GitForkIcon,
  GitMergeIcon,
  TestTube01Icon,
} from "@hugeicons/core-free-icons";
import { useLocale, useTranslations } from "next-intl";
import { type ReactNode, useMemo, useState, useTransition } from "react";
import { Link, usePathname } from "@/i18n/navigation";
import { readsOf } from "@/lib/model/conditions";
import { exprText } from "@/lib/model/expr-text";
import { toKey } from "@/lib/model/keys";
import { calledOf } from "@/lib/model/names";
import type { RuleAction } from "@/lib/model/rule-actions";
import {
  type Added,
  addCondition,
  at,
  isAlways,
  keyOfPath,
  negate,
  type Path,
  partOf,
  pathOfKey,
  put,
  remove,
  ruleGraph,
  ruleLines,
  wrap,
} from "@/lib/model/rule-tree";
import { applyCommandAction } from "../../../../actions";
import type { AttrInfo } from "../../../_components/condition-builder";
import { Diagnostics } from "../../../_components/diagnostics";
import { ModelFrame } from "../../../_components/model-frame";
import { type Reopened, ReopenedAlert, reopenedBy } from "../../../_components/review-steps";
import { useRefusal } from "../../../_components/use-refusal";
import { kindIcon } from "../../../editor/_components/element-node";
import { type Rule, useModelWords } from "../../../editor/_components/use-model-words";
import { ValuesForm } from "../../../simulate/_components/values-form";
import { ActionFields, ConditionFields, firstAction, firstCondition } from "./part-fields";
import { openingValues, useRuleWork } from "./use-rule-work";

/** No Rule has this id: an id has no hyphen. */
const NEW = "new-rule";
const PIECES = {
  condition: FilterHorizontalIcon,
  and: GitMergeIcon,
  or: GitForkIcon,
  not: Cancel01Icon,
  action: ArrowRight02Icon,
} as const;
type Piece = keyof typeof PIECES;

/** A Rule as it is being written; `name` only for a new one, whose id comes from it. */
interface Work {
  rule: Rule;
  name?: string;
}
/** What is not saved yet, by product and Rule: going to another view and back does not lose it. */
const kept = new Map<string, Record<string, Work>>();

const blank: Work = { rule: { id: "", priority: 0, when: { k: "lit", v: true }, actions: [] }, name: "" };

/** Wireframe D37: a Rule as a map. AND, OR and NOT join its conditions; every part shows what it says with the test values. */
export function RuleBuilder({
  productId,
  code,
  initialDraft,
  canEdit,
}: {
  productId: string;
  code: string;
  initialDraft: DraftView;
  canEdit: boolean;
}) {
  const t = useTranslations("RuleBuilder");
  const tm = useTranslations("Map");
  const ts = useTranslations("Studio");
  const locale = useLocale();
  const phone = useIsMobile();
  const [draft, setDraft] = useState(initialDraft);
  const [works, setWorks] = useState<Record<string, Work>>(() => kept.get(productId) ?? {});
  const [chosen, setChosen] = useState<string | null>(null);
  const [trying, setTrying] = useState(false);
  const [trial, setTrial] = useState<{ id: string; values: Selections } | null>(null);
  const [refused, setRefused] = useState<string | null>(null);
  const [reopened, setReopened] = useState<Reopened>(null);
  const refusal = useRefusal();
  const [pending, startTransition] = useTransition();
  const { document } = draft;
  const { model } = document;
  const words = useModelWords(model);

  // In the address, so that a link opens a Rule and Back goes to the one before.
  const asked = usePathname().split("/").at(-1) ?? "";
  const current = asked === NEW || model.rules.some((r) => r.id === asked) ? asked : (model.rules[0]?.id ?? NEW);
  const saved = model.rules.find((r) => r.id === current);
  const work = works[current] ?? (saved ? { rule: saved } : blank);
  const { rule } = work;
  const dirty = (id: string) => {
    const w = works[id];
    return w !== undefined && JSON.stringify(w.rule) !== JSON.stringify(model.rules.find((r) => r.id === id));
  };
  const keep = (next: Record<string, Work>) => {
    kept.set(productId, next);
    setWorks(next);
  };
  const open = (id: string) => {
    const url = new URL(window.location.href);
    url.pathname = url.pathname.replace(/[^/]+$/, id);
    window.history.pushState(null, "", url);
    setChosen(null);
    setRefused(null);
  };
  const edit = (patch: Partial<Rule>, name = work.name) =>
    keep({ ...works, [current]: { rule: { ...rule, ...patch }, name } });
  const drop = (id: string) => {
    const { [id]: _gone, ...rest } = works;
    return rest;
  };

  const example = useMemo(() => (current === NEW ? {} : openingValues(document, current)), [document, current]);
  const selections = trial?.id === current ? trial.values : example;
  const id = current === NEW ? toKey(work.name ?? "") : current;
  const taken = current === NEW && model.rules.some((r) => r.id === id);
  const { found, wrong, truth, formulas, states, outcome, leaves, readable } = useRuleWork(
    document,
    rule,
    id && !taken ? id : "new_rule",
    selections,
  );
  const graph = useMemo(() => ruleGraph(rule), [rule]);

  const attributes = model.attributes as AttrInfo[];
  const reads = useMemo(() => readsOf(model), [model]);
  const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 2, useGrouping: "always" });
  /** What an attribute or a formula is worth with the test values. */
  const worth = (id: string): string => {
    const value = selections[id] ?? states.get(id)?.value ?? formulas[id];
    if (value === undefined || value === null) return t("notSet");
    if (Array.isArray(value)) return value.map((v) => words.option(id, v)).join(", ");
    // Still a span: nothing chosen yet.
    if (typeof value === "object") return t("notSet");
    if (typeof value !== "number") return words.option(id, value);
    const attribute = model.attributes.find((a) => a.id === id);
    return `${number.format(value)}${attribute?.type === "quantity" ? ` ${attribute.unit}` : ""}`;
  };

  const path = chosen === null ? null : pathOfKey(chosen);
  const part = path ? at(rule.when, path) : undefined;
  const actionAt = chosen?.startsWith("then.") ? Number(chosen.slice(5)) : -1;
  const action = rule.actions[actionAt];
  const selected = (part && !isAlways(part)) || action ? chosen : null;

  const added = (next: Added) => {
    edit({ when: next.when });
    setChosen(keyOfPath(next.path));
  };
  const add = (piece: Piece, where: Path = path ?? []) => {
    const first = attributes[0];
    if (!first) return;
    if (piece === "action") {
      edit({ actions: [...rule.actions, firstAction(first)] });
      setChosen(`then.${rule.actions.length}`);
    } else if (piece === "not") {
      if (isAlways(rule.when)) return;
      const here = at(rule.when, where);
      if (here) edit({ when: put(rule.when, where, negate(here)) });
      setChosen(keyOfPath(where));
    } else if (piece === "condition") added(addCondition(rule.when, where, firstCondition(first)));
    else added(wrap(rule.when, where, piece, firstCondition(first)));
  };
  const change = (next: Expr) => path && edit({ when: put(rule.when, path, next) });
  const setAction = (next: RuleAction) => edit({ actions: rule.actions.map((a, i) => (i === actionAt ? next : a)) });
  const cut = () => {
    if (action) edit({ actions: rule.actions.filter((_, i) => i !== actionAt) });
    else if (path) edit({ when: remove(rule.when, path) });
    setChosen(null);
  };

  const whole = id !== "" && !taken && rule.actions.length > 0;
  const broken = !readable || wrong.size > 0 || found.some((d) => d.level === "error");
  const save = () =>
    startTransition(async () => {
      const r = await applyCommandAction(productId, {
        type: current === NEW ? "rule.add" : "rule.update",
        rule: { ...rule, ...(current === NEW && work.name?.trim() ? { label: work.name.trim() } : {}), id },
      });
      setRefused(r.ok ? null : refusal(r));
      if (!r.ok) return;
      setReopened(reopenedBy(draft, r.data));
      setDraft(r.data);
      keep(drop(current));
      if (current === NEW) open(id);
    });

  const names = (r: Rule) => textIn(r.message, locale) ?? words.rule(r);
  const title = current === NEW ? work.name || t("new") : names(rule);
  const says = (key: string): { state?: "success" | "error"; badge: ReactNode } => {
    if (wrong.has(key)) return { state: "error", badge: <Badge variant="destructive">{t("wrong")}</Badge> };
    const v = truth.get(key);
    return v
      ? { state: "success", badge: <Badge variant="success">{t("true")}</Badge> }
      : { badge: <Badge variant="neutral">{t(v === undefined ? "unknown" : "false")}</Badge> };
  };
  const eyebrow = (text: string) => (
    <span className="font-mono text-mono-label text-muted-foreground uppercase">{text}</span>
  );

  const nodes: FlowNodeItem[] = graph.nodes.map((n) => {
    const { key } = n;
    const pick = () => setChosen((now) => (now === key ? null : key));
    const box = { id: key, x: n.x, y: n.y, width: n.width, height: n.height, marked: key === selected };
    const card = (children: ReactNode): FlowNodeItem => ({ ...box, children });
    if (n.kind === "and" || n.kind === "or" || n.kind === "not")
      return card(
        <FlowJoint
          selected={key === selected}
          state={leaves.some((l) => wrong.has(keyOfPath(l.path)) && within(l.path, n.path)) ? "error" : says(key).state}
          onSelect={pick}
        >
          {t(`piece.${n.kind}`)}
        </FlowJoint>,
      );
    if (n.kind === "attribute") {
      const ids = n.leaf?.reads ?? [];
      const owner = keyOfPath(n.path ?? []);
      return card(
        <FlowNode
          icon={formulaOf(model, ids[0]) ? kindIcon.formula : kindIcon.attribute}
          kind={ids.length > 1 ? tm("attributes") : tm(`kind.${formulaOf(model, ids[0]) ? "formula" : "attribute"}`)}
          title={ids.map(words.name).join(", ")}
          lines={1}
          onSelect={() => setChosen(owner)}
        >
          {ids.map((x) => (
            <FlowNodeRow key={x} label={ids.length > 1 ? words.name(x) : t("trialValue")}>
              {worth(x)}
            </FlowNodeRow>
          ))}
        </FlowNode>,
      );
    }
    if (n.kind === "condition" && n.leaf)
      return card(
        <FlowNode
          icon={FilterHorizontalIcon}
          tone="primary"
          kind={t("condition")}
          title={words.expr(n.leaf.expr)}
          selected={key === selected}
          state={says(key).state}
          status={says(key).badge}
          onSelect={pick}
        />,
      );
    if (n.kind === "always")
      return card(
        <FlowNode
          icon={FilterHorizontalIcon}
          tone="primary"
          kind={t("always")}
          title={t("alwaysText")}
          onSelect={() => (canEdit ? add("condition") : undefined)}
        />,
      );
    if (n.kind === "otherwise")
      return card(<FlowNode icon={ArrowRight02Icon} kind={t("otherwise")} title={t("otherwiseText")} lines={1} dim />);
    const does = rule.actions[n.action ?? 0] as Rule["actions"][number];
    const target = model.attributes.find((a) => a.id === does.attr);
    const fired = outcome === "fired";
    return card(
      <FlowNode
        icon={ArrowRight02Icon}
        kind={t("then")}
        title={words.action(does)}
        selected={key === selected}
        state={fired ? "success" : undefined}
        status={fired ? <Badge variant="success">{t("applies")}</Badge> : null}
        onSelect={pick}
      >
        {target?.module ? (
          <FlowNodeRow label={t("inModule")}>{words.title({ kind: "module", id: target.module })}</FlowNodeRow>
        ) : null}
      </FlowNode>,
    );
  });
  const edges: FlowEdgeItem[] = graph.lines.map((l) => {
    const key = keyOfPath(l.path);
    return {
      id: l.id,
      from: { node: l.from },
      to: { node: l.to },
      state: wrong.has(key)
        ? "error"
        : l.end === "otherwise"
          ? "dim"
          : (l.end === "then" ? outcome === "fired" : truth.get(key))
            ? "active"
            : "default",
      label: l.end ? t(l.end).toLowerCase() : undefined,
    };
  });
  if (rule.actions.length === 0) {
    const root = graph.nodes.find((n) => n.key === keyOfPath([]));
    const last = Math.max(...graph.nodes.filter((n) => n.kind !== "otherwise").map((n) => n.x + n.width));
    if (root) {
      const at = nodes.findIndex((n) => n.id === "otherwise");
      if (at >= 0) nodes.splice(at, 1);
      nodes.push({
        id: "then",
        x: last + 90,
        y: root.y + root.height / 2 - 38,
        width: 210,
        height: 76,
        children: (
          <FlowNode
            icon={ArrowRight02Icon}
            kind={t("noAction")}
            title={t("noActionText")}
            onSelect={() => (canEdit ? add("action") : undefined)}
          />
        ),
      });
      const end = edges.findIndex((e) => e.id === "otherwise");
      if (end >= 0) edges.splice(end, 1);
      edges.push({ id: "then", from: { node: keyOfPath([]) }, to: { node: "then" }, dashed: true });
    }
  }

  const joint = part ? partOf(part) : undefined;
  const written = (
    <>
      <span className="text-label">{t("written")}</span>
      <CodeBlock size="sm" variant="inverted" className="flex-none">
        <CodeBlockContent wrap>
          {ruleLines(rule, plain).map((l, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: lines of one text
            <CodeBlockLine key={i}>{l}</CodeBlockLine>
          ))}
        </CodeBlockContent>
      </CodeBlock>
      {wrong.size > 0 ? null : found.length ? (
        <>
          <span className="text-label">{t(broken ? "refusedTitle" : "warnedTitle")}</span>
          <Diagnostics model={model} diagnostics={found} />
        </>
      ) : whole ? (
        <Alert variant="success" appearance="soft">
          <Icon name="check" />
          <AlertTitle>{t("acceptedTitle")}</AlertTitle>
          <AlertDescription>
            {t(`acceptedText.${outcome === "fired" || outcome === "idle" || outcome === "off" ? outcome : "open"}`)}
          </AlertDescription>
        </Alert>
      ) : null}
    </>
  );
  /** The fields of what is chosen: a condition, a joint or an action. */
  const fields = (
    <>
      {selected && wrong.has(selected) ? (
        <Alert variant="destructive" appearance="soft">
          <Icon name="circle-alert" />
          <AlertTitle>{t("wrongTitle")}</AlertTitle>
          <AlertDescription>{t("wrongText")}</AlertDescription>
        </Alert>
      ) : null}
      {action ? (
        canEdit ? (
          <ActionFields action={action} attributes={attributes} words={words} onChange={setAction} />
        ) : (
          <strong className="text-lead font-medium">{words.action(action)}</strong>
        )
      ) : joint?.kind === "condition" ? (
        joint.condition && canEdit ? (
          <ConditionFields condition={joint.condition} reads={reads} attributes={model.attributes} onChange={change} />
        ) : (
          <>
            <strong className="text-lead font-medium">{part ? words.expr(part) : null}</strong>
            {canEdit ? <p className="m-0 text-label font-regular text-muted-foreground">{t("complex")}</p> : null}
          </>
        )
      ) : joint?.kind === "not" ? (
        <p className="m-0 text-label font-regular text-muted-foreground">{t("notText")}</p>
      ) : joint && part && (part.k === "and" || part.k === "or") ? (
        <Field>
          <FieldLabel htmlFor="rule-join">{t("join")}</FieldLabel>
          <NativeSelect
            id="rule-join"
            className="w-full"
            disabled={!canEdit}
            value={part.k}
            onChange={(e) => change({ ...part, k: e.target.value as "and" | "or" })}
          >
            <NativeSelectOption value="and">{t("all")}</NativeSelectOption>
            <NativeSelectOption value="or">{t("any")}</NativeSelectOption>
          </NativeSelect>
        </Field>
      ) : null}
      {canEdit && selected ? (
        <span className="flex flex-wrap gap-2">
          {joint?.kind === "and" || joint?.kind === "or" ? (
            <Button variant="outline" size="sm" onClick={() => add("condition")}>
              {t("addHere")}
            </Button>
          ) : null}
          {joint
            ? (["and", "or"] as const).map((k) => (
                <Button key={k} variant="outline" size="sm" onClick={() => add(k)}>
                  {t(`wrap.${k}`)}
                </Button>
              ))
            : null}
          {joint ? (
            <Button variant="outline" size="sm" onClick={() => add("not")}>
              {t(joint.kind === "not" ? "unnegate" : "negate")}
            </Button>
          ) : null}
          <Button variant="destructive-outline" size="sm" onClick={cut}>
            {t("remove")}
          </Button>
        </span>
      ) : null}
    </>
  );
  const head = action
    ? t("action")
    : joint
      ? joint.kind === "condition"
        ? t("condition")
        : t(`piece.${joint.kind}`)
      : `${t("rule")}${id ? ` · ${id}` : ""}`;
  /** The Rule's own fields, when none of its parts is chosen. */
  const own = (
    <FieldGroup>
      {current === NEW ? (
        <Field data-invalid={taken || undefined}>
          <FieldLabel htmlFor="rule-name">{ts("label")}</FieldLabel>
          <Input
            id="rule-name"
            aria-invalid={taken}
            value={work.name ?? ""}
            onChange={(e) => edit({}, e.target.value)}
          />
          {taken ? (
            <FieldError>{t("taken")}</FieldError>
          ) : (
            <FieldDescription>
              {ts("id")}: <code className="font-mono">{id || "…"}</code>
            </FieldDescription>
          )}
        </Field>
      ) : null}
      <Field>
        <FieldLabel htmlFor="rule-message">{ts("message")}</FieldLabel>
        <Input
          id="rule-message"
          disabled={!canEdit}
          value={textIn(rule.message, locale) ?? ""}
          onChange={(e) =>
            edit({ message: e.target.value ? withTextIn(rule.message, locale, e.target.value) : undefined })
          }
        />
      </Field>
      <Field>
        <FieldLabel htmlFor="rule-priority">{ts("priority")}</FieldLabel>
        <Input
          id="rule-priority"
          type="number"
          step={1}
          disabled={!canEdit}
          value={String(rule.priority)}
          onChange={(e) => edit({ priority: Math.trunc(Number(e.target.value)) })}
        />
      </Field>
    </FieldGroup>
  );

  const touched = dirty(current);
  const saveButton = (size: "default" | "bar") => (
    <Button size={size} disabled={pending || !whole || broken || !touched} onClick={save}>
      {pending ? ts("saving") : t("save")}
    </Button>
  );
  const tryButton = (
    <Button variant="outline" onClick={() => setTrying(true)}>
      <Icon name={TestTube01Icon} />
      {t("trial")}
    </Button>
  );
  const wanted = new Set(leaves.flatMap((l) => l.reads).flatMap((x) => readBy(model, x)));
  const trialDialog = (
    <ResponsiveDialog
      open={trying}
      onOpenChange={setTrying}
      title={t("trial")}
      description={t("trialText")}
      footer={<Button onClick={() => setTrying(false)}>{t("close")}</Button>}
    >
      {wanted.size ? (
        <ValuesForm
          attributes={model.attributes.filter((a) => wanted.has(a.id))}
          states={states}
          selections={selections}
          words={words}
          onChange={(x, value) => {
            const { [x]: _was, ...rest } = selections;
            setTrial({ id: current, values: value === undefined ? rest : { ...rest, [x]: value } });
          }}
        />
      ) : (
        <p className="m-0 text-label font-regular text-muted-foreground">{t("trialNone")}</p>
      )}
    </ResponsiveDialog>
  );
  const alert = refused ? (
    <Alert variant="destructive">
      <AlertDescription>{refused}</AlertDescription>
    </Alert>
  ) : reopened ? (
    <ReopenedAlert was={reopened} onClose={() => setReopened(null)} />
  ) : null;
  const trueOnes = leaves.filter((l) => truth.get(keyOfPath(l.path))).length;
  const frame = {
    productId,
    code,
    view: "rules" as const,
    title: t("crumb"),
    number: draft.number,
    state: (
      <>
        <Badge variant="warning">{ts("draftBadge", { number: draft.number })}</Badge>
        <span className="truncate text-label">
          {[current === NEW ? id : calledOf(rule), title].filter(Boolean).join(" · ")}
        </span>
      </>
    ),
    actions: (
      <>
        {canEdit && touched ? (
          <Button
            variant="ghost"
            onClick={() => {
              keep(drop(current));
              setChosen(null);
            }}
          >
            {t("reset")}
          </Button>
        ) : null}
        {tryButton}
        {canEdit ? saveButton("default") : null}
      </>
    ),
    foot: (
      <>
        <span className={broken ? "text-destructive" : whole && !found.length ? "text-success" : "text-warning"}>
          ●{" "}
          {broken
            ? t("invalid")
            : !whole
              ? t("incomplete")
              : found.length
                ? t("warned", { count: found.length })
                : t("valid")}
        </span>
        <span>{t("trueCount", { count: trueOnes, total: leaves.length })}</span>
        {touched ? <span className="text-warning">{t("unsaved")}</span> : null}
      </>
    ),
  };

  if (model.rules.length === 0 && !canEdit)
    return (
      <ModelFrame {...frame} actions={null} foot={null} state={undefined}>
        <Empty>
          <EmptyHeader>
            <EmptyTitle>{t("crumb")}</EmptyTitle>
            <EmptyDescription>{t("emptyRead")}</EmptyDescription>
          </EmptyHeader>
        </Empty>
      </ModelFrame>
    );

  if (phone) {
    const row = (key: string, words: ReactNode, end?: ReactNode) => (
      <Item variant="card" size="entry" nowrap render={<button type="button" onClick={() => setChosen(key)} />}>
        <ItemContent>
          <ItemTitle>{words}</ItemTitle>
        </ItemContent>
        {end ? <ItemActions>{end}</ItemActions> : null}
      </Item>
    );
    const branch = (e: Expr, at: Path): ReactNode => {
      const p = partOf(e);
      const key = keyOfPath(at);
      if (p.kind === "condition")
        return isAlways(e) ? (
          <p key={key} className="m-0 text-label font-regular text-muted-foreground">
            {ts("always")}
          </p>
        ) : (
          <div key={key} className="flex flex-col">
            {row(key, words.expr(e), says(key).badge)}
          </div>
        );
      return (
        <div key={key} className="flex flex-col gap-2">
          {row(
            key,
            <>
              <Badge variant="neutral">{t(`piece.${p.kind}`)}</Badge>{" "}
              {p.kind === "not" ? null : t(p.kind === "and" ? "all" : "any")}
            </>,
            says(key).badge,
          )}
          <div className="flex flex-col gap-2 ps-5">{p.parts.map((x, i) => branch(x, [...at, i]))}</div>
        </div>
      );
    };
    return (
      <ModelFrame
        {...frame}
        detail={[current === NEW ? id : calledOf(rule), ts("draftBadge", { number: draft.number }).toLowerCase()].join(
          " · ",
        )}
      >
        <div className="flex flex-1 flex-col gap-3.5 p-4">
          {alert}
          <NativeSelect
            aria-label={t("list")}
            className="w-full"
            value={current}
            onChange={(e) => open(e.target.value)}
          >
            {model.rules.map((r) => (
              <NativeSelectOption key={r.id} value={r.id}>
                {`${calledOf(r)} · ${names(r)}`}
              </NativeSelectOption>
            ))}
            {canEdit ? <NativeSelectOption value={NEW}>{t("new")}</NativeSelectOption> : null}
          </NativeSelect>
          {current === NEW ? own : null}
          {eyebrow(ts("when"))}
          {branch(rule.when, [])}
          {eyebrow(t("then"))}
          {rule.actions.map((a, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: an action is where it stands in the Rule
            <div key={i} className="flex flex-col">
              {row(
                `then.${i}`,
                words.action(a),
                outcome === "fired" ? <Badge variant="success">{t("applies")}</Badge> : null,
              )}
            </div>
          ))}
          {canEdit ? (
            <Button variant="outline" onClick={() => add("action")}>
              <Icon name="plus" />
              {t("piece.action")}
            </Button>
          ) : null}
          {written}
          {tryButton}
          {canEdit ? (
            <div className="sticky bottom-0 -mx-4 mt-auto -mb-4 grid grid-cols-2 gap-2 border-t border-border bg-background px-4 pt-3 pb-7">
              <Button size="bar" variant="outline" onClick={() => add("condition", [])}>
                {t("piece.condition")}
              </Button>
              {saveButton("bar")}
            </div>
          ) : null}
          <ResponsiveDialog open={selected !== null} onOpenChange={(on) => (on ? null : setChosen(null))} title={head}>
            <div className="flex flex-col gap-3.5 pb-6">{fields}</div>
          </ResponsiveDialog>
          {trialDialog}
        </div>
      </ModelFrame>
    );
  }

  const heading = (text: string) => <span className="font-mono text-mono-label uppercase">{text}</span>;
  return (
    <ModelFrame {...frame}>
      <div className="flex min-h-0 flex-1">
        <aside
          aria-label={t("list")}
          className="flex w-65 flex-none flex-col gap-2.5 overflow-y-auto border-e border-border px-3 py-3"
        >
          <SidebarGroup>
            <SidebarGroupLabel>{heading(t("list"))}</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {model.rules.map((r) => (
                  <SidebarMenuItem key={r.id}>
                    <SidebarMenuButton size="sm" isActive={r.id === current} onClick={() => open(r.id)}>
                      <Icon name={dirty(r.id) ? "pencil" : kindIcon.rule} />
                      <span>{calledOf(r)}</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
                {canEdit ? (
                  <SidebarMenuItem>
                    <SidebarMenuButton size="sm" isActive={current === NEW} onClick={() => open(NEW)}>
                      <Icon name="plus" />
                      <span>{t("new")}</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ) : null}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
          {canEdit ? (
            <SidebarGroup>
              <SidebarGroupLabel>{heading(t("add"))}</SidebarGroupLabel>
              <SidebarGroupContent>
                <div className="flex flex-col gap-2">
                  {(Object.keys(PIECES) as Piece[]).map((piece) => (
                    <Button
                      key={piece}
                      variant="outline"
                      className="justify-start"
                      disabled={attributes.length === 0 || (piece === "not" && isAlways(rule.when))}
                      onClick={() => add(piece)}
                      {...flowDrag(piece)}
                    >
                      <Icon name={PIECES[piece]} />
                      <span className="flex-1 text-start">{t(`piece.${piece}`)}</span>
                      <Icon name="plus" />
                    </Button>
                  ))}
                  <p className="m-0 text-caption text-muted-foreground">{t("addHint")}</p>
                </div>
              </SidebarGroupContent>
            </SidebarGroup>
          ) : null}
        </aside>
        <div className="relative min-w-0 flex-1">
          <Flow
            nodes={nodes}
            edges={edges}
            // Framed anew when a part comes or goes, so what the Rule does stays in sight.
            view={`${current} ${nodes.length}`}
            onClear={() => setChosen(null)}
            onDropItem={
              canEdit
                ? (item, node) => add(item as Piece, pathOfKey((node ?? "").replace(/^read:/, "")) ?? [])
                : undefined
            }
            legend={<FlowLegend items={[{ label: t("legendTrue"), tone: "primary" }, { label: t("legendFalse") }]} />}
            labels={{
              map: t("mapLabel", { rule: title }),
              zoomIn: tm("zoomIn"),
              zoomOut: tm("zoomOut"),
              fit: tm("fit"),
              overview: tm("overview"),
            }}
          />
          {alert ? <div className="absolute inset-x-4 top-4 z-10">{alert}</div> : null}
        </div>
        <FlowPanel label={t("panel")} labels={{ open: tm("panelOpen"), close: tm("panelClose") }} chosen={selected}>
          {eyebrow(head)}
          {selected ? fields : own}
          {current === NEW && !selected && !rule.actions.length && isAlways(rule.when) ? (
            <p className="m-0 text-label font-regular text-muted-foreground">{t("emptyText")}</p>
          ) : (
            written
          )}
          {saved && !selected ? (
            <Link
              className={buttonClass({ variant: "link", size: "inline", className: "self-start" })}
              href={`/app/products/${productId}/editor?el=rule:${saved.id}`}
            >
              {t("openInEditor")}
            </Link>
          ) : null}
        </FlowPanel>
      </div>
      {trialDialog}
    </ModelFrame>
  );
}

/** An expression with the model's own ids and bare numbers. */
const plain = (e: Expr) => exprText(e, "en").replace(/(\d),(?=\d{3})/g, "$1");
const within = (path: Path, group: Path = []) => group.every((x, i) => path[i] === x);
const formulaOf = (model: DraftView["document"]["model"], id: string | undefined) =>
  model.formulas.find((f) => f.id === id);
/** An attribute itself, or all those a formula is made from. */
function readBy(model: DraftView["document"]["model"], id: string): string[] {
  const formula = formulaOf(model, id);
  return formula ? [...refsOf(formula.expr as Expr)].flatMap((x) => readBy(model, x)) : [id];
}
