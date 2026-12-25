"use client";

import type { DraftDiagnostic, DraftDocument } from "@cpq-platform/engine";
import { Badge } from "@cpq-platform/ui/components/badge";
import { FlowNode, FlowNodeRow, type FlowTone } from "@cpq-platform/ui/components/flow";
import { Icon, type IconName } from "@cpq-platform/ui/components/icon";
import { FunctionSquareIcon } from "@hugeicons/core-free-icons";
import { useTranslations } from "next-intl";
import { type ComponentProps, memo } from "react";
import {
  type ElementKind,
  type ElementRef,
  type GraphNode,
  keyOf,
  LOOSE,
  type NodeKind,
  sameElement,
} from "@/lib/model/graph";
import type { ModelWords } from "./use-model-words";

type Model = DraftDocument["model"];
/** What the engine found, by element key. */
export type Marks = Map<string, DraftDiagnostic[]>;

export const kindIcon: Record<ElementKind, IconName | ComponentProps<typeof Icon>["name"]> = {
  module: "package",
  attribute: "ruler",
  rule: "workflow",
  constraint: "lock",
  formula: FunctionSquareIcon,
};
export const kindTone: Record<NodeKind, FlowTone> = {
  module: "ink",
  rule: "primary",
  constraint: "warning",
  formula: "success",
};

const levelOf = (found: DraftDiagnostic[] | undefined) =>
  !found?.length ? undefined : found.some((d) => d.level === "error") ? "error" : "warning";

/** One node of the map (D3). Drawn again only when something of its own changes. */
export const ElementNode = memo(function ElementNode({
  node,
  model,
  words,
  marks,
  selected,
  dim,
  proposed,
  onSelect,
}: {
  node: GraphNode;
  model: Model;
  words: ModelWords;
  marks: Marks;
  /** What is chosen, when it is this node or one of its attributes. */
  selected: ElementRef | null;
  dim?: boolean;
  /** F3.7.11: eve's waiting change adds or alters it. */
  proposed?: boolean;
  onSelect?: (ref: ElementRef) => void;
}) {
  const t = useTranslations("Map");
  const ref: ElementRef = { kind: node.kind, id: node.id };
  const own = marks.get(keyOf(ref)) ?? [];
  const inside = node.attributes.flatMap((a) => marks.get(keyOf({ kind: "attribute", id: a.id })) ?? []);
  const found = [...own, ...inside];
  const state = levelOf(found);
  const module = node.kind === "module" ? model.modules.find((m) => m.id === node.id) : undefined;
  const rule = node.kind === "rule" ? model.rules.find((r) => r.id === node.id) : undefined;
  const constraint = node.kind === "constraint" ? model.constraints.find((c) => c.id === node.id) : undefined;
  const named = words.kind(ref);

  return (
    <FlowNode
      icon={kindIcon[node.kind]}
      tone={kindTone[node.kind]}
      kind={named}
      title={words.title(ref)}
      selected={sameElement(selected, ref)}
      state={state}
      dim={dim}
      change={proposed ? "proposed" : undefined}
      lines={rule || constraint ? 2 : 1}
      onSelect={onSelect ? () => onSelect(ref) : undefined}
      status={
        state ? (
          <Badge variant={state === "error" ? "destructive" : "warning"}>
            <Icon name={state === "error" ? "circle-alert" : "triangle-alert"} />
            {found.length}
            <span className="sr-only">{t(state === "error" ? "errors" : "warnings", { count: found.length })}</span>
          </Badge>
        ) : proposed ? (
          <Badge variant="ai">
            <Icon name="sparkles" />
            {t("proposed")}
          </Badge>
        ) : module?.toggle ? (
          <Badge variant="neutral">{t("optional")}</Badge>
        ) : null
      }
    >
      {node.attributes.map((a) => {
        const attribute: ElementRef = { kind: "attribute", id: a.id };
        return (
          <FlowNodeRow
            key={a.id}
            id={a.id}
            label={a.label ?? a.id}
            selected={sameElement(selected, attribute)}
            state={levelOf(marks.get(keyOf(attribute)))}
            onSelect={onSelect ? () => onSelect(attribute) : undefined}
          >
            {words.values(a)}
          </FlowNodeRow>
        );
      })}
      {rule ? <FlowNodeRow label={t("priority")}>{rule.priority}</FlowNodeRow> : null}
      {constraint ? <FlowNodeRow label={t("effect")}>{t(`severity.${constraint.severity}`)}</FlowNodeRow> : null}
    </FlowNode>
  );
});

export const isLoose = (ref: ElementRef) => ref.kind === "module" && ref.id === LOOSE;
