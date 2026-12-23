"use client";

import { type DraftDiagnostic, type DraftDocument, textIn } from "@cpq-platform/engine";
import { Alert, AlertDescription, AlertTitle } from "@cpq-platform/ui/components/alert";
import { Badge } from "@cpq-platform/ui/components/badge";
import { Button, buttonClass } from "@cpq-platform/ui/components/button";
import { CodeBlock, CodeBlockContent, CodeBlockLine } from "@cpq-platform/ui/components/code-block";
import { DescriptionItem, DescriptionList } from "@cpq-platform/ui/components/description-list";
import { FlowPanel } from "@cpq-platform/ui/components/flow";
import { Icon } from "@cpq-platform/ui/components/icon";
import { useLocale, useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { Link } from "@/i18n/navigation";
import { connectable } from "@/lib/model/connect";
import {
  type ElementRef,
  edgesAround,
  elementOf,
  keyOf,
  type ModelGraph,
  neighbours,
  pricesUsing,
} from "@/lib/model/graph";
import { Diagnostics } from "../../_components/diagnostics";
import { FormulaEditor } from "../../_components/formula-editor";
import { useStudio } from "../../_components/studio-context";
import { type ChangeElement, ElementFields } from "./element-fields";
import { isLoose, type Marks } from "./element-node";
import type { ModelWords } from "./use-model-words";

/** D3's right column: what is chosen on the map in full, or the engine's verdict when nothing is. */
export function Inspector({
  graph,
  model,
  priceLists,
  words,
  marks,
  diagnostics,
  selected,
  onSelect,
  onEdit,
  onRemove,
  onDuplicate,
  onLink,
  onChange,
  pending,
}: {
  graph: ModelGraph;
  model: DraftDocument["model"];
  priceLists: DraftDocument["priceLists"];
  words: ModelWords;
  marks: Marks;
  diagnostics: DraftDiagnostic[];
  selected: ElementRef | null;
  onSelect: (ref: ElementRef) => void;
  onEdit?: (ref: ElementRef) => void;
  onRemove?: (ref: ElementRef) => Promise<void>;
  /** Rules and constraints only: what is often written again with one number changed. */
  onDuplicate?: (ref: ElementRef) => void;
  /** To join it to another element, without drawing on the map. */
  onLink?: (ref: ElementRef) => void;
  /** Changes a field in place; without it the panel only reads. */
  onChange?: ChangeElement;
  pending: boolean;
}) {
  const t = useTranslations("Map");
  const locale = useLocale();
  const { productId } = useStudio();
  const shell = (eyebrow: string, body: ReactNode) => (
    <FlowPanel
      label={t("properties")}
      labels={{ open: t("panelOpen"), close: t("panelClose") }}
      chosen={selected && keyOf(selected)}
    >
      <span className="font-mono text-mono-label text-muted-foreground uppercase">{eyebrow}</span>
      {body}
    </FlowPanel>
  );

  if (!selected)
    return shell(
      t("verdict"),
      <>
        {diagnostics.length ? (
          <Diagnostics
            model={model}
            diagnostics={diagnostics}
            onOpen={(d) => {
              const ref = elementOf(model, d);
              if (ref) onSelect(ref);
            }}
          />
        ) : (
          <Alert variant="success">
            <Icon name="check" />
            <AlertTitle>{t("cleanTitle")}</AlertTitle>
            <AlertDescription>{t("cleanText")}</AlertDescription>
          </Alert>
        )}
        <p className="m-0 text-label font-regular text-muted-foreground">{t("hint")}</p>
        <DescriptionList>
          <DescriptionItem term={t("reads")}>{graph.edges.filter((e) => e.kind === "reads").length}</DescriptionItem>
          <DescriptionItem term={t("changes")}>
            {graph.edges.filter((e) => e.kind === "changes").length}
          </DescriptionItem>
        </DescriptionList>
      </>,
    );

  const module = selected.kind === "module" ? model.modules.find((m) => m.id === selected.id) : undefined;
  const attribute = selected.kind === "attribute" ? model.attributes.find((a) => a.id === selected.id) : undefined;
  const rule = selected.kind === "rule" ? model.rules.find((r) => r.id === selected.id) : undefined;
  const constraint = selected.kind === "constraint" ? model.constraints.find((c) => c.id === selected.id) : undefined;
  const formula = selected.kind === "formula" ? model.formulas.find((f) => f.id === selected.id) : undefined;
  const inModule = attribute?.module ?? rule?.module ?? constraint?.module;
  const message = textIn(rule?.message ?? constraint?.message, locale);
  const found = marks.get(keyOf(selected)) ?? [];

  const around = edgesAround(graph, selected);
  const self = keyOf(selected);
  /** The elements at the other end of these edges, once each. */
  const others = (kind: "reads" | "changes" | "switches", side: "source" | "target") =>
    neighbours(around, selected, kind, side);
  const prices = attribute || formula ? pricesUsing(priceLists, selected.id) : [];
  const links = (term: string, refs: ElementRef[]) =>
    refs.length ? (
      <DescriptionItem term={term} mono={false}>
        <span className="flex flex-col items-end gap-1">
          {refs.map((r) => (
            <Button key={keyOf(r)} variant="link" size="inline" onClick={() => onSelect(r)}>
              {words.called(r)}
            </Button>
          ))}
        </span>
      </DescriptionItem>
    ) : null;
  const written = (term: string, lines: string[]) => (
    <div className="flex flex-col gap-1.5">
      <span className="text-label">{term}</span>
      <CodeBlock variant="muted" size="sm">
        <CodeBlockContent wrap>
          {lines.map((l) => (
            <CodeBlockLine key={l}>{l}</CodeBlockLine>
          ))}
        </CodeBlockContent>
      </CodeBlock>
    </div>
  );
  // The group without a module is not an element.
  const editable = !isLoose(selected);

  return shell(
    words.kind(selected),
    <>
      <strong className="text-lead font-medium">{words.title(selected)}</strong>
      {found.length ? <Diagnostics model={model} diagnostics={found} /> : null}
      {onChange && !isLoose(selected) ? <ElementFields key={self} selected={selected} change={onChange} /> : null}
      {rule ? (
        <>
          {written(t("condition"), [
            rule.when.k === "lit" && rule.when.v === true ? t("always") : words.expr(rule.when),
          ])}
          {onEdit ? (
            <Link
              className={buttonClass({ variant: "link", size: "inline", className: "self-start" })}
              href={`/app/products/${productId}/rules/${rule.id}`}
            >
              {t("editCondition")}
            </Link>
          ) : null}
          {written(t("then"), rule.actions.map(words.action))}
        </>
      ) : null}
      {constraint ? (
        <>
          {written(t("mustHold"), [words.expr(constraint.expr)])}
          {onEdit ? (
            <Link
              className={buttonClass({ variant: "link", size: "inline", className: "self-start" })}
              href={`/app/products/${productId}/constraints/${constraint.id}`}
            >
              {t("editCondition")}
            </Link>
          ) : null}
        </>
      ) : null}
      {formula && onChange ? (
        <FormulaEditor
          // Another formula, or this one changed from outside (an undo), starts the text again.
          key={`${self} ${JSON.stringify(formula.expr)} ${formula.unit}`}
          formula={formula}
          id={formula.id}
          onSave={(next) =>
            onChange<typeof formula>(selected, ({ unit: _was, ...now }) => ({
              ...now,
              expr: next.expr,
              ...(next.unit ? { unit: next.unit } : {}),
            }))
          }
        />
      ) : formula ? (
        written(t("expression"), [words.expr(formula.expr)])
      ) : null}
      <DescriptionList>
        {(rule || constraint) && !found.length ? (
          <DescriptionItem term={t("state")} mono={false}>
            <Badge variant="success">
              <Icon name="check" />
              {t(rule ? "validRule" : "validConstraint")}
            </Badge>
          </DescriptionItem>
        ) : null}
        {rule && !onChange ? <DescriptionItem term={t("priority")}>{rule.priority}</DescriptionItem> : null}
        {constraint && !onChange ? (
          <DescriptionItem term={t("effect")} mono={false}>
            {t(`severity.${constraint.severity}`)}
          </DescriptionItem>
        ) : null}
        {rule && message && !onChange ? (
          <DescriptionItem term={t("message")} mono={false}>
            {message}
          </DescriptionItem>
        ) : null}
        {attribute ? (
          <>
            <DescriptionItem term={t("type")} mono={false}>
              {t(`types.${attribute.type}`)}
            </DescriptionItem>
            <DescriptionItem term={t("values")}>{words.values(attribute)}</DescriptionItem>
            {onChange ? null : (
              <DescriptionItem term={t("required")} mono={false}>
                {t(attribute.required === false ? "no" : "yes")}
              </DescriptionItem>
            )}
          </>
        ) : null}
        {formula?.unit && !onChange ? <DescriptionItem term={t("unit")}>{formula.unit}</DescriptionItem> : null}
        {module?.toggle ? links(t("toggledBy"), [{ kind: "attribute", id: module.toggle }]) : null}
        {inModule && !onChange ? links(t("kind.module"), [{ kind: "module", id: inModule }]) : null}
        {module
          ? links(
              t("attributes"),
              model.attributes.filter((a) => a.module === module.id).map((a) => ({ kind: "attribute", id: a.id })),
            )
          : null}
        {isLoose(selected) ? null : <DescriptionItem term={t("code")}>{selected.id}</DescriptionItem>}
        {links(t("readsWhat"), others("reads", "source"))}
        {links(t("changesWhat"), others("changes", "target"))}
        {attribute ? links(t("switchesWhat"), others("switches", "target")) : null}
        {links(t("readBy"), others("reads", "target"))}
        {links(t("changedBy"), others("changes", "source"))}
        {prices.length ? (
          <DescriptionItem term={t("inPrices")} mono={false}>
            {prices.map((p) => p.label).join(", ")}
          </DescriptionItem>
        ) : null}
      </DescriptionList>
      {editable && onEdit && onRemove ? (
        <span className="mt-auto flex flex-wrap gap-2 pt-2">
          {formula ? null : (
            <Button variant="outline" disabled={pending} onClick={() => onEdit(selected)}>
              <Icon name="pencil" />
              {t("edit")}
            </Button>
          )}
          {onLink && connectable(model, selected).length ? (
            <Button variant="outline" disabled={pending} onClick={() => onLink(selected)}>
              <Icon name="link" />
              {t("linkButton")}
            </Button>
          ) : null}
          {onDuplicate && (rule || constraint) ? (
            <Button variant="outline" disabled={pending} onClick={() => onDuplicate(selected)}>
              <Icon name="copy" />
              {t("duplicate")}
            </Button>
          ) : null}
          <Button variant="destructive-outline" disabled={pending} onClick={() => void onRemove(selected)}>
            <Icon name="trash" />
            {t("remove")}
          </Button>
        </span>
      ) : null}
    </>,
  );
}
