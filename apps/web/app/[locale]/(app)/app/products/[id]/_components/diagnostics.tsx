"use client";

import type { DraftDiagnostic, DraftDocument } from "@cpq-platform/engine";
import { Badge } from "@cpq-platform/ui/components/badge";
import { Button } from "@cpq-platform/ui/components/button";
import { Item, ItemContent, ItemDescription, ItemGroup, ItemTitle } from "@cpq-platform/ui/components/item";
import { useTranslations } from "next-intl";
import { elementOf } from "@/lib/model/graph";
import { type ModelWords, useModelWords } from "../editor/_components/use-model-words";

type Model = DraftDocument["model"];

/** The engine's codes that have a sentence of their own; the rest keeps the engine's words. */
const SAID = [
  "type_error",
  "formula_cycle",
  "contradiction",
  "dead_option",
  "unreachable_rule",
  "conflicting_rules",
  "ambiguous_defaults",
  "always_violated",
  "empty_range",
  "duplicate_id",
  "duplicate_option",
  "unknown_module",
  "bad_module_toggle",
  "unknown_unit",
] as const;

/** The name behind an id the engine points at, whatever kind of element it is. */
function nameOf(model: Model, words: ModelWords, id: string): string {
  for (const kind of ["rule", "constraint"] as const)
    if (model[`${kind}s`].some((x) => x.id === id)) return words.called({ kind, id });
  return words.name(id);
}

/** What the engine found, in the modeler's language and with the names they gave. */
export function useDiagnosticText(model: Model) {
  const t = useTranslations("Studio");
  const words = useModelWords(model);
  return (d: DraftDiagnostic): string => {
    // An id nothing answers to any more: its name went with it.
    if (d.names?.length && (d.code === "type_error" || d.code === "unknown_reference"))
      return t("found.missing", { name: d.names.join(", ") });
    const code = SAID.find((c) => c === d.code);
    if (!code) return d.message;
    return t(`found.${code}`, {
      other: d.related?.map((id) => nameOf(model, words, id)).join(", ") ?? "",
      options:
        d.names?.map((o) => words.option(d.where ?? "", o === "true" || o === "false" ? o === "true" : o)).join(", ") ??
        "",
    });
  };
}

/** Wireframe D25: the engine's verdict, live after every change; on the map (D3) each finding opens its element. */
export function Diagnostics({
  model,
  diagnostics,
  onOpen,
}: {
  model: Model;
  diagnostics: DraftDiagnostic[];
  onOpen?: (d: DraftDiagnostic) => void;
}) {
  const t = useTranslations("Studio");
  const words = useModelWords(model);
  const text = useDiagnosticText(model);
  const named = (d: DraftDiagnostic) => {
    const ref = elementOf(model, d);
    // A part of the drawing, not an element of the model.
    if (!ref && d.where?.startsWith("visual ")) return t("found.drawing", { part: d.where.slice(7) });
    const line = d.where?.match(/^drawing (plan|elevation)(?::(\d+))?$/);
    if (!ref && line) return t("found.drawingLine", { view: line[1] as string, line: Number(line[2] ?? 0) });
    return ref ? words.called(ref) : d.where;
  };
  if (diagnostics.length === 0) return <p className="text-sm text-muted-foreground">{t("noDiagnostics")}</p>;
  return (
    <ItemGroup>
      {diagnostics.map((d) => (
        <Item key={`${d.code}-${d.where ?? ""}-${d.message}`} size="xs">
          <ItemContent>
            <ItemTitle>
              <Badge variant={d.level === "error" ? "destructive" : "warning"}>{t(`found.${d.level}`)}</Badge>
              {d.where && onOpen ? (
                <Button variant="link" size="inline" onClick={() => onOpen(d)}>
                  {named(d)}
                </Button>
              ) : d.where ? (
                <span className="text-caption">{named(d)}</span>
              ) : null}
            </ItemTitle>
            <ItemDescription>{text(d)}</ItemDescription>
          </ItemContent>
        </Item>
      ))}
    </ItemGroup>
  );
}
