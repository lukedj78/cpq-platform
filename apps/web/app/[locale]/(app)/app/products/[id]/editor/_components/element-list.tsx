"use client";

import type { DraftDocument } from "@cpq-platform/engine";
import { Alert, AlertDescription, AlertTitle } from "@cpq-platform/ui/components/alert";
import { Badge } from "@cpq-platform/ui/components/badge";
import { Icon } from "@cpq-platform/ui/components/icon";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@cpq-platform/ui/components/tabs";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import type { ElementRef, ModelGraph } from "@/lib/model/graph";
import { ElementNode, isLoose, type Marks } from "./element-node";
import type { ModelWords } from "./use-model-words";

const KINDS = ["module", "rule", "constraint", "formula"] as const;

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
  review: ReactNode;
}) {
  const t = useTranslations("Map");
  return (
    <div className="flex flex-1 flex-col gap-3.5 p-4">
      <span className="flex flex-wrap gap-1.5">
        {status}
        <Badge variant={errors ? "destructive" : "success"}>{t("errors", { count: errors })}</Badge>
        {warnings ? <Badge variant="warning">{t("warnings", { count: warnings })}</Badge> : null}
      </span>
      {alert}
      <Tabs defaultValue={model.rules.length ? "rule" : "module"}>
        <TabsList phone="fill">
          {KINDS.map((kind) => (
            <TabsTrigger key={kind} value={kind}>
              {t(`kinds.${kind}`)}
            </TabsTrigger>
          ))}
        </TabsList>
        {KINDS.map((kind) => {
          const nodes = graph.nodes.filter((n) => n.kind === kind);
          return (
            <TabsContent key={kind} value={kind}>
              <div className="flex flex-col gap-3.5 pt-3.5">
                <Alert variant="neutral">
                  <Icon name="info" />
                  <AlertTitle>{t("phoneNoteTitle")}</AlertTitle>
                  <AlertDescription>{t("phoneNote")}</AlertDescription>
                </Alert>
                {nodes.length ? null : <p className="m-0 text-label text-muted-foreground">{t("none")}</p>}
                {nodes.map((n) => (
                  <ElementNode
                    key={n.key}
                    node={n}
                    model={model}
                    words={words}
                    marks={marks}
                    selected={null}
                    standalone
                    onSelect={
                      onOpen
                        ? (ref) => {
                            if (ref.kind !== "formula" && !isLoose(ref)) onOpen(ref);
                          }
                        : undefined
                    }
                  />
                ))}
              </div>
            </TabsContent>
          );
        })}
      </Tabs>
      {review ? (
        <div className="sticky bottom-0 -mx-4 mt-auto -mb-4 flex gap-2 border-t border-border bg-background px-4 pt-3 pb-7">
          {review}
        </div>
      ) : null}
    </div>
  );
}
