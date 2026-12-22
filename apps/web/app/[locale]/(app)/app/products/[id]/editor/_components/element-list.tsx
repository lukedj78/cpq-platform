"use client";

import type { DraftDocument } from "@cpq-platform/engine";
import { Alert, AlertDescription, AlertTitle } from "@cpq-platform/ui/components/alert";
import { Badge } from "@cpq-platform/ui/components/badge";
import { Button } from "@cpq-platform/ui/components/button";
import { Icon } from "@cpq-platform/ui/components/icon";
import { Item, ItemActions, ItemContent, ItemDescription, ItemTitle } from "@cpq-platform/ui/components/item";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@cpq-platform/ui/components/tabs";
import { useTranslations } from "next-intl";
import { type ReactNode, useState } from "react";
import { type ElementKind, type ElementRef, type GraphNode, keyOf, type ModelGraph } from "@/lib/model/graph";
import { isLoose, type Marks } from "./element-node";
import type { ModelWords } from "./use-model-words";

const KINDS = ["module", "rule", "constraint", "formula"] as const;
type Kind = (typeof KINDS)[number];

/** D3 on a phone: the same elements as cards, one kind at a time; a card opens to be corrected. */
export function ElementList({
  graph,
  model,
  words,
  marks,
  status,
  errors,
  warnings,
  alert,
  onOpen,
  onAdd,
  back,
  review,
}: {
  graph: ModelGraph;
  model: DraftDocument["model"];
  words: ModelWords;
  marks: Marks;
  status: ReactNode;
  errors: number;
  warnings: number;
  alert: ReactNode;
  onOpen?: (ref: ElementRef) => void;
  /** A new element of the kind being read. */
  onAdd?: (kind: ElementKind) => void;
  /** Undo, redo, discard. */
  back: ReactNode;
  review: ReactNode;
}) {
  const t = useTranslations("Map");
  const [tab, setTab] = useState<Kind>(model.rules.length ? "rule" : "module");
  const count = (kind: Kind) => graph.nodes.filter((n) => n.kind === kind).length;
  /** A card's last line: what the map's node says in its rows. */
  const detail = (n: GraphNode): string => {
    if (n.kind === "module") return n.attributes.map((a) => a.label ?? a.id).join(" · ");
    const rule = n.kind === "rule" ? model.rules.find((r) => r.id === n.id) : undefined;
    if (rule) return `${t("priority")} ${rule.priority}`;
    const constraint = n.kind === "constraint" ? model.constraints.find((c) => c.id === n.id) : undefined;
    if (constraint) return `${t("effect")}: ${t(`severity.${constraint.severity}`)}`;
    const formula = model.formulas.find((f) => f.id === n.id);
    return formula ? words.expr(formula.expr) : "";
  };
  return (
    <div className="flex flex-1 flex-col gap-3.5 p-4">
      <span className="flex items-center justify-between gap-1.5">
        <span className="flex flex-wrap gap-1.5">
          {status}
          <Badge variant={errors ? "destructive" : "success"}>{t("errors", { count: errors })}</Badge>
          {warnings ? <Badge variant="warning">{t("warnings", { count: warnings })}</Badge> : null}
        </span>
        <span className="flex flex-none">{back}</span>
      </span>
      {alert}
      <Tabs value={tab} onValueChange={(v) => setTab(v as Kind)}>
        <TabsList phone="fill">
          {KINDS.map((kind) => (
            <TabsTrigger key={kind} value={kind}>
              {t(`kinds.${kind}`)} {count(kind) || null}
            </TabsTrigger>
          ))}
        </TabsList>
        {KINDS.map((kind) => {
          const nodes = graph.nodes.filter((n) => n.kind === kind);
          return (
            <TabsContent key={kind} value={kind}>
              <div className="flex flex-col gap-3.5">
                <Alert variant="neutral" appearance="soft">
                  <Icon name="info" />
                  <AlertTitle>{t("phoneNoteTitle")}</AlertTitle>
                  <AlertDescription>{t("phoneNote")}</AlertDescription>
                </Alert>
                {nodes.length ? null : <p className="m-0 text-label text-muted-foreground">{t("none")}</p>}
                {nodes.map((n) => {
                  const ref: ElementRef = { kind: n.kind, id: n.id };
                  const found = [
                    ...(marks.get(n.key) ?? []),
                    ...n.attributes.flatMap((a) => marks.get(keyOf({ kind: "attribute", id: a.id })) ?? []),
                  ];
                  const failing = found.some((d) => d.level === "error");
                  const open = onOpen && !isLoose(ref) ? () => onOpen(ref) : undefined;
                  return (
                    <Item
                      key={n.key}
                      variant="card"
                      size="entry"
                      nowrap
                      render={open ? <button type="button" onClick={open} /> : undefined}
                    >
                      <ItemContent>
                        <ItemDescription size="code">
                          {isLoose(ref) || n.kind === "module" ? t("kind.module") : words.called(ref)}
                        </ItemDescription>
                        <ItemTitle>{words.title(ref)}</ItemTitle>
                        <ItemDescription>{detail(n)}</ItemDescription>
                      </ItemContent>
                      <ItemActions>
                        {found.length ? (
                          <Badge variant={failing ? "destructive" : "warning"}>
                            {t(failing ? "errors" : "warnings", { count: found.length })}
                          </Badge>
                        ) : kind === "rule" || kind === "constraint" ? (
                          <Badge variant="success">{t(kind === "rule" ? "validRule" : "validConstraint")}</Badge>
                        ) : null}
                      </ItemActions>
                    </Item>
                  );
                })}
              </div>
            </TabsContent>
          );
        })}
      </Tabs>
      {review || onAdd ? (
        <div className="sticky bottom-0 -mx-4 mt-auto -mb-4 flex gap-2 border-t border-border bg-background px-4 pt-3 pb-7">
          {onAdd ? (
            <Button
              variant="outline"
              size="bar"
              disabled={tab === "formula" && !model.attributes.length}
              onClick={() => onAdd(tab)}
            >
              <Icon name="plus" />
              {t("add")}
            </Button>
          ) : null}
          {review}
        </div>
      ) : null}
    </div>
  );
}
