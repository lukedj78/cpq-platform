"use client";

import {
  applyCommand,
  checkDraft,
  type DraftDiagnostic,
  type DraftDocument,
  ProductModelSchema,
} from "@cpq-platform/engine";
import { Alert, AlertDescription } from "@cpq-platform/ui/components/alert";
import { useTranslations } from "next-intl";
import { useDeferredValue, useMemo } from "react";
import { type ElementRef, elementOf } from "@/lib/model/graph";
import { Diagnostics } from "./diagnostics";
import { useStudio } from "./studio-context";

/** What the engine says of an edited draft that is about this element, or that the draft did not have before. */
export function newFindings(document: DraftDocument, edited: DraftDocument, ref: ElementRef): DraftDiagnostic[] {
  const same = (d: DraftDiagnostic) => `${d.code} ${d.where} ${d.message}`;
  const before = new Set(checkDraft(document).diagnostics.map(same));
  return checkDraft(edited).diagnostics.filter((d) => {
    const at = elementOf(edited.model, d);
    return (at?.kind === ref.kind && at.id === ref.id) || !before.has(same(d));
  });
}

/** Why what this form sent did not go through: the form stays open, with what was written in it. */
export function Refused() {
  const { refused } = useStudio();
  return refused ? (
    <Alert variant="destructive" live inset>
      <AlertDescription>{refused}</AlertDescription>
    </Alert>
  ) : null;
}

/**
 * Under a form that is still open: what the engine would say were it saved as it is (F3.2.3). Nothing while the form
 * does not make an element yet.
 */
export function Consequences({
  kind,
  element,
  isNew,
}: {
  kind: "attribute" | "rule" | "constraint";
  element: { id: string } | null;
  isNew: boolean;
}) {
  const t = useTranslations("Formula");
  const { draft } = useStudio();
  const { document } = draft;
  const unnamed = t("unnamed");
  // The form makes a new object at every letter: its text says whether anything changed.
  const text = useDeferredValue(element ? JSON.stringify(element) : "");
  const result = useMemo(() => {
    if (!text) return null;
    const read = JSON.parse(text) as { id: string };
    const it = read.id ? read : { ...read, id: "new_element", label: unnamed };
    const done = applyCommand(document, { type: `${kind}.${isNew ? "add" : "update"}`, [kind]: it });
    // A number out of any range, while it is typed, is not a model the engine can read.
    if (!done.ok || !ProductModelSchema.safeParse(done.document.model).success) return null;
    return { model: done.document.model, found: newFindings(document, done.document, { kind, id: it.id }) };
  }, [document, text, kind, isNew, unnamed]);
  if (!result?.found.length) return <Refused />;
  return (
    <div role="status" className="flex flex-col gap-1.5">
      <Refused />
      <span className="text-label">{t("consequences")}</span>
      <Diagnostics model={result.model} diagnostics={result.found} />
    </div>
  );
}
