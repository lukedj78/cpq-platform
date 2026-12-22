"use client";

import {
  availableValues,
  checkDraft,
  compile,
  type DraftDiagnostic,
  type DraftDocument,
  evaluate,
  isUnit,
  type Selections,
  UNITS,
  writeExpression,
} from "@cpq-platform/engine";
import { Alert, AlertDescription, AlertTitle } from "@cpq-platform/ui/components/alert";
import { Button } from "@cpq-platform/ui/components/button";
import { DescriptionItem, DescriptionList } from "@cpq-platform/ui/components/description-list";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@cpq-platform/ui/components/field";
import { Icon } from "@cpq-platform/ui/components/icon";
import { Input } from "@cpq-platform/ui/components/input";
import { NativeSelect, NativeSelectOption } from "@cpq-platform/ui/components/native-select";
import { ResponsiveDialog } from "@cpq-platform/ui/components/responsive-dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@cpq-platform/ui/components/table";
import { useLocale, useTranslations } from "next-intl";
import { useDeferredValue, useId, useMemo, useState } from "react";
import { checkFormula, modelBeside } from "@/lib/model/formula-check";
import { elementOf } from "@/lib/model/graph";
import { toKey } from "@/lib/model/keys";
import { calledOf } from "@/lib/model/names";
import { attributesBehind } from "@/lib/model/reads";
import { useModelWords } from "../editor/_components/use-model-words";
import { ValuesForm } from "../simulate/_components/values-form";
import { Diagnostics } from "./diagnostics";
import { ExpressionField } from "./expression-field";
import { useStudio } from "./studio-context";

type Model = DraftDocument["model"];
type Formula = Model["formulas"][number];

/** A text not saved yet, by product and formula: choosing something else on the map does not lose it. */
const kept = new Map<string, string>();

/** The engine on a formula as it is being typed: whether it holds, what it is worth, what it breaks elsewhere. */
function useFormulaWork(document: DraftDocument, id: string, typed: string, selections: Selections) {
  const text = useDeferredValue(typed);
  const { model } = document;
  const beside = useMemo(() => modelBeside(model, id), [model, id]);
  const check = useMemo(() => checkFormula(model, beside, id, text), [model, beside, id, text]);
  const { expr } = check;
  const edited = useMemo<DraftDocument | null>(() => {
    if (!expr) return null;
    const known = model.formulas.some((f) => f.id === id);
    const formulas = known
      ? model.formulas.map((f) => (f.id === id ? { ...f, expr } : f))
      : [...model.formulas, { id: id || "new_formula", expr }];
    return { ...document, model: { ...model, formulas } };
  }, [document, model, id, expr]);
  const found = useMemo<DraftDiagnostic[]>(() => {
    if (!edited) return [];
    const same = (d: DraftDiagnostic) => `${d.code} ${d.where} ${d.message}`;
    const before = new Set(checkDraft(document).diagnostics.map(same));
    return checkDraft(edited).diagnostics.filter((d) => {
      const ref = elementOf(edited.model, d);
      return (ref?.kind === "formula" && ref.id === id) || !before.has(same(d));
    });
  }, [document, edited, id]);
  const trial = useMemo(() => {
    if (!edited) return null;
    const cm = compile(edited.model);
    return {
      worth: evaluate(cm, selections).formulas[id || "new_formula"],
      states: new Map(availableValues(cm, selections).attributes.map((a) => [a.id, a])),
    };
  }, [edited, selections, id]);
  return { check, expr, found, trial, settled: text === typed };
}

/** Wireframe D7: a formula written as text, checked by the engine at every letter and tried with values. */
export function FormulaEditor({
  formula,
  id,
  name,
  onSave,
}: {
  /** The formula to change; null for a new one, whose id and name come from the form it is in. */
  formula: Formula | null;
  id: string;
  name?: string;
  onSave: (formula: Formula) => Promise<boolean>;
}) {
  const t = useTranslations("Formula");
  const ts = useTranslations("Studio");
  const tr = useTranslations("RuleBuilder");
  const tm = useTranslations("Map");
  const locale = useLocale();
  const field = useId();
  const { productId, draft, pending } = useStudio();
  const { document } = draft;
  const { model } = document;
  const words = useModelWords(model);
  const saved = formula ? writeExpression(formula.expr) : "";
  const key = `${productId}:${formula?.id ?? ""}`;
  const [text, setText] = useState(() => kept.get(key) ?? saved);
  const [unit, setUnit] = useState(formula?.unit ?? "");
  const [selections, setSelections] = useState<Selections>({});
  const { check, expr, found, trial, settled } = useFormulaWork(document, id, text, selections);

  const write = (next: string) => {
    if (next === saved) kept.delete(key);
    else kept.set(key, next);
    setText(next);
  };
  const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 4, useGrouping: "always" });
  const worth = trial?.worth;
  const suffix = unit ? ` ${unit}` : "";
  const wanted = expr ? attributesBehind(model, expr) : new Set<string>();
  const broken = !expr || !settled || found.some((d) => d.level === "error" && elementOf(model, d)?.id === id);
  const touched = text !== saved || unit !== (formula?.unit ?? "");

  return (
    <FieldGroup>
      <ExpressionField model={model} words={words} self={id} text={text} onChange={write} check={check} />
      <Field>
        <FieldLabel htmlFor={`${field}-unit`}>{ts("unit")}</FieldLabel>
        <NativeSelect id={`${field}-unit`} className="w-full" value={unit} onChange={(e) => setUnit(e.target.value)}>
          <NativeSelectOption value="">{t("noUnit")}</NativeSelectOption>
          {[...new Set([...(unit ? [unit] : []), ...Object.keys(UNITS)])].map((u) => (
            <NativeSelectOption key={u} value={u}>
              {isUnit(u) ? u : t("otherUnit", { unit: u })}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </Field>
      {found.length ? (
        <div className="flex flex-col gap-1.5">
          <span className="text-label">{t("consequences")}</span>
          <Diagnostics model={model} diagnostics={found} />
        </div>
      ) : expr && touched ? (
        <Alert variant="success" appearance="soft">
          <Icon name="check" />
          <AlertTitle>{tr("acceptedTitle")}</AlertTitle>
          <AlertDescription>{t("accepted")}</AlertDescription>
        </Alert>
      ) : null}
      {trial && wanted.size ? (
        <>
          <span className="text-label">{t("trial")}</span>
          <ValuesForm
            attributes={model.attributes.filter((a) => wanted.has(a.id))}
            states={trial.states}
            selections={selections}
            words={words}
            onChange={(x, value) =>
              setSelections(({ [x]: _was, ...rest }) => (value === undefined ? rest : { ...rest, [x]: value }))
            }
          />
        </>
      ) : null}
      {trial ? (
        <DescriptionList>
          <DescriptionItem term={t("result")}>
            {worth === undefined
              ? t("noResult")
              : typeof worth === "number"
                ? `${number.format(worth)}${suffix}`
                : `${t("between", { min: number.format(worth.min), max: number.format(worth.max) })}${suffix}`}
          </DescriptionItem>
        </DescriptionList>
      ) : null}
      <span className="flex gap-2">
        <Button
          disabled={pending || broken || !touched || !id}
          onClick={async () => {
            if (!expr) return;
            const { unit: _was, ...rest } = formula ?? { id, label: name };
            if (await onSave({ ...rest, expr, ...(unit ? { unit } : {}) })) kept.delete(key);
          }}
        >
          {pending ? ts("saving") : tr("save")}
        </Button>
        {formula && touched ? (
          <Button
            variant="ghost"
            onClick={() => {
              write(saved);
              setUnit(formula.unit ?? "");
            }}
          >
            {tr("reset")}
          </Button>
        ) : null}
      </span>
    </FieldGroup>
  );
}

/** The same form in a window: a new formula, or one opened from a list or a phone. */
export function FormulaDialog({
  formula,
  onClose,
  onSave,
}: {
  formula: Formula | null;
  onClose: () => void;
  onSave: (formula: Formula) => Promise<boolean>;
}) {
  const t = useTranslations("Studio");
  const tm = useTranslations("Map");
  const { draft } = useStudio();
  const { model } = draft.document;
  const [name, setName] = useState(formula ? calledOf(formula) : "");
  const id = formula?.id ?? toKey(name);
  const taken = !formula && [...model.attributes, ...model.formulas].some((x) => x.id === id);
  return (
    <ResponsiveDialog
      open
      onOpenChange={(open) => (open ? null : onClose())}
      title={formula ? `${tm("kind.formula")} · ${calledOf(formula)}` : tm("kind.formula")}
    >
      <div className="flex flex-col gap-4 pb-4">
        {formula ? null : (
          <Field data-invalid={taken || undefined}>
            <FieldLabel htmlFor="formula-name">{t("label")}</FieldLabel>
            <Input id="formula-name" aria-invalid={taken} value={name} onChange={(e) => setName(e.target.value)} />
            {taken ? (
              <FieldError>{t("refused.duplicate")}</FieldError>
            ) : (
              <FieldDescription>
                {t("id")}: <code className="font-mono">{id || "…"}</code>
              </FieldDescription>
            )}
          </Field>
        )}
        <FormulaEditor formula={formula} id={taken ? "" : id} name={name.trim()} onSave={onSave} />
      </div>
    </ResponsiveDialog>
  );
}

/** The formulas of the draft as a list. */
export function FormulasTab() {
  const t = useTranslations("Studio");
  const tm = useTranslations("Map");
  const { draft, canEdit, apply, pending } = useStudio();
  const { model } = draft.document;
  const words = useModelWords(model);
  const [editing, setEditing] = useState<Formula | "new" | null>(null);
  return (
    <div className="flex flex-col gap-4 py-4">
      {canEdit ? (
        <div>
          <Button disabled={model.attributes.length === 0} onClick={() => setEditing("new")}>
            {t("add")}
          </Button>
        </div>
      ) : null}
      {model.formulas.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("none")}</p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("label")}</TableHead>
              <TableHead>{tm("expression")}</TableHead>
              <TableHead>{t("unit")}</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {model.formulas.map((f) => (
              <TableRow key={f.id}>
                <TableCell>
                  <div className="flex flex-col">
                    <span className="font-medium">{calledOf(f)}</span>
                    <code className="font-mono text-xs text-muted-foreground">{f.id}</code>
                  </div>
                </TableCell>
                <TableCell>
                  <span className="text-sm text-muted-foreground">{words.expr(f.expr)}</span>
                </TableCell>
                <TableCell>{f.unit ?? ""}</TableCell>
                <TableCell className="text-right">
                  {canEdit ? (
                    <div className="flex justify-end gap-1">
                      <Button variant="ghost" size="sm" onClick={() => setEditing(f)}>
                        {t("edit")}
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={pending}
                        onClick={() => void apply({ type: "formula.remove", id: f.id })}
                      >
                        {t("remove")}
                      </Button>
                    </div>
                  ) : null}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
      {editing ? (
        <FormulaDialog
          formula={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
          onSave={async (formula) => {
            const ok = await apply({ type: editing === "new" ? "formula.add" : "formula.update", formula });
            if (ok) setEditing(null);
            return ok;
          }}
        />
      ) : null}
    </div>
  );
}
