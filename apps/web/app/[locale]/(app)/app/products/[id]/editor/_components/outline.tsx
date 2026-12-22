"use client";

import type { DraftDocument } from "@cpq-platform/engine";
import { Button } from "@cpq-platform/ui/components/button";
import { Icon } from "@cpq-platform/ui/components/icon";
import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@cpq-platform/ui/components/sidebar";
import { useTranslations } from "next-intl";
import { type ElementKind, type ElementRef, keyOf, type ModelGraph, sameElement } from "@/lib/model/graph";
import { kindIcon, type Marks } from "./element-node";
import type { ModelWords } from "./use-model-words";

/** A Rule and a Constraint start from the same question, which tells one from the other. */
const ADD = ["module", "attribute", "rule", "formula"] as const;

/** D3's left column: what can be added, then the whole model as a list that finds each element on the map. */
export function Outline({
  graph,
  model,
  words,
  marks,
  selected,
  onSelect,
  onAdd,
}: {
  graph: ModelGraph;
  model: DraftDocument["model"];
  words: ModelWords;
  marks: Marks;
  selected: ElementRef | null;
  onSelect: (ref: ElementRef) => void;
  onAdd?: (kind: ElementKind) => void;
}) {
  const t = useTranslations("Map");
  const head = (words: string) => <span className="font-mono text-mono-label uppercase">{words}</span>;
  const entry = (ref: ElementRef, label: string, inside = false) => (
    <SidebarMenuItem key={keyOf(ref)} className={inside ? "ms-3.5" : undefined}>
      <SidebarMenuButton size="sm" isActive={sameElement(selected, ref)} onClick={() => onSelect(ref)}>
        <Icon name={marks.has(keyOf(ref)) ? "triangle-alert" : kindIcon[ref.kind]} />
        <span>{label}</span>
      </SidebarMenuButton>
    </SidebarMenuItem>
  );
  return (
    <aside
      aria-label={t("elements")}
      className="flex w-65 flex-none flex-col gap-2.5 overflow-y-auto border-e border-border px-3 py-3"
    >
      {onAdd ? (
        <SidebarGroup>
          <SidebarGroupLabel>{head(t("add"))}</SidebarGroupLabel>
          <SidebarGroupContent>
            <div className="flex flex-col gap-2">
              {ADD.map((kind) => (
                <Button
                  key={kind}
                  variant="outline"
                  className="justify-start"
                  disabled={kind === "formula" && !model.attributes.length}
                  onClick={() => onAdd(kind)}
                >
                  <Icon name={kindIcon[kind]} />
                  <span className="flex-1 text-start">{t(kind === "rule" ? "ruleOrConstraint" : `kind.${kind}`)}</span>
                  <Icon name="plus" />
                </Button>
              ))}
            </div>
          </SidebarGroupContent>
        </SidebarGroup>
      ) : null}
      <SidebarGroup>
        <SidebarGroupLabel>{head(t("structure"))}</SidebarGroupLabel>
        <SidebarGroupContent>
          <SidebarMenu>
            {graph.nodes
              .filter((n) => n.kind === "module")
              .flatMap((n) => [
                entry({ kind: "module", id: n.id }, words.title({ kind: "module", id: n.id })),
                ...n.attributes.map((a) => entry({ kind: "attribute", id: a.id }, a.label ?? a.id, true)),
              ])}
          </SidebarMenu>
        </SidebarGroupContent>
      </SidebarGroup>
      {(["rule", "constraint", "formula"] as const).map((kind) => {
        const list = { rule: model.rules, constraint: model.constraints, formula: model.formulas }[kind];
        return list.length ? (
          <SidebarGroup key={kind}>
            <SidebarGroupLabel>{head(`${t(`kinds.${kind}`)} · ${list.length}`)}</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>{list.map((x) => entry({ kind, id: x.id }, words.called({ kind, id: x.id })))}</SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ) : null;
      })}
    </aside>
  );
}
