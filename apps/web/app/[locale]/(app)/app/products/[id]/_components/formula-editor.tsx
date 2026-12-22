"use client";

import {
  availableValues,
  checkDraft,
  compile,
  type DraftDiagnostic,
  type DraftDocument,
  EXPRESSION_FUNCTIONS,
  evaluate,
  isUnit,
  type Selections,
  UNITS,
  writeExpression,
} from "@cpq-platform/engine";
import { Alert, AlertDescription, AlertTitle } from "@cpq-platform/ui/components/alert";
import { Button } from "@cpq-platform/ui/components/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@cpq-platform/ui/components/command";
import { DescriptionItem, DescriptionList } from "@cpq-platform/ui/components/description-list";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@cpq-platform/ui/components/field";
import { Icon } from "@cpq-platform/ui/components/icon";
import { Input } from "@cpq-platform/ui/components/input";
import { NativeSelect, NativeSelectOption } from "@cpq-platform/ui/components/native-select";
import { Popover, PopoverContent, PopoverTrigger } from "@cpq-platform/ui/components/popover";
import { ResponsiveDialog } from "@cpq-platform/ui/components/responsive-dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@cpq-platform/ui/components/table";
import { Textarea } from "@cpq-platform/ui/components/textarea";
import { useLocale, useTranslations } from "next-intl";
import { useDeferredValue, useId, useMemo, useRef, useState } from "react";
import { checkFormula, type FormulaProblem, modelBeside } from "@/lib/model/formula-check";
import { elementOf } from "@/lib/model/graph";
import { toKey } from "@/lib/model/keys";
import { calledOf } from "@/lib/model/names";
import { attributesBehind } from "@/lib/model/reads";
import { type ModelWords, useModelWords } from "../editor/_components/use-model-words";
import { ValuesForm } from "../simulate/_components/values-form";
import { Diagnostics } from "./diagnostics";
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
  return { ...check, found, trial, settled: text === typed };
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
  const box = useRef<HTMLTextAreaElement>(null);
  const { expr, problem, found, trial, settled } = useFormulaWork(document, id, text, selections);

  const write = (next: string) => {
    if (next === saved) kept.delete(key);
    else kept.set(key, next);
    setText(next);
  };
  /** Puts something in the place of a stretch of the text, and the caret after it. */
  const place = (what: string, from: number, to: number) => {
    write(text.slice(0, from) + what + text.slice(to));
    requestAnimationFrame(() => {
      box.current?.focus();
      box.current?.setSelectionRange(from + what.length, from + what.length);
    });
  };
  const insert = (what: string) => {
    const from = box.current?.selectionStart ?? text.length;
    const to = box.current?.selectionEnd ?? from;
    const before = text.slice(0, from);
    place(`${before && !/[\s(]$/.test(before) ? " " : ""}${what}`, from, to);
  };

  const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 4, useGrouping: "always" });
  const worth = trial?.worth;
  const suffix = unit ? ` ${unit}` : "";
  const wanted = expr ? attributesBehind(model, expr) : new Set<string>();
  const broken = !expr || !settled || found.some((d) => d.level === "error" && elementOf(model, d)?.id === id);
  const touched = text !== saved || unit !== (formula?.unit ?? "");
  // An empty box is not a mistake yet.
  const wrong = problem && text.trim() ? problem : null;

  return (
    <FieldGroup>
      <Field data-invalid={wrong ? true : undefined}>
        <span className="flex items-center justify-between gap-2">
          <FieldLabel htmlFor={`${field}-text`}>{tm("expression")}</FieldLabel>
          <Insert model={model} words={words} self={id} onPick={insert} />
        </span>
        <Textarea
          ref={box}
          id={`${field}-text`}
          variant="ink"
          rows={4}
          spellCheck={false}
          autoCapitalize="off"
          autoCorrect="off"
          aria-invalid={wrong ? true : undefined}
          placeholder={t("placeholder")}
          value={text}
          onChange={(e) => write(e.target.value)}
        />
        {wrong ? (
          <Wrong
            problem={wrong}
            words={words}
            onShow={() => {
              box.current?.focus();
              box.current?.setSelectionRange(wrong.from, Math.max(wrong.to, wrong.from));
            }}
            onReplace={(by) => {
              const at = text.indexOf(wrong.found, wrong.from);
              if (at >= 0) place(by, at, at + wrong.found.length);
            }}
          />
        ) : (
          <FieldDescription>{expr ? t("reads", { text: words.expr(expr) }) : t("help")}</FieldDescription>
        )}
      </Field>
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

/** What is wrong in the text, where, and what could stand there instead. */
function Wrong({
  problem,
  words,
  onShow,
  onReplace,
}: {
  problem: FormulaProblem;
  words: ModelWords;
  onShow: () => void;
  onReplace: (by: string) => void;
}) {
  const t = useTranslations("Formula");
  const { code, found } = problem;
  const instead = problem.instead ?? [];
  // The keys a table wants are to be read, not to be put in the place of the whole.
  const offered = code === "key_count" ? [] : instead.slice(0, 6);
  const quoted = found.length > 40 ? `${found.slice(0, 40)}…` : found;
  return (
    <>
      <FieldError>
        {t(`problem.${code}`, { found: code === "itself" ? words.name(found) : quoted, keys: instead.join(", ") })}
      </FieldError>
      <span className="flex flex-wrap items-center gap-2">
        {offered.map((x) => (
          <Button key={x} variant="outline" size="xs" onClick={() => onReplace(x)}>
            {x}
          </Button>
        ))}
        {found ? (
          <Button variant="link" size="inline" onClick={onShow}>
            {t("show")}
          </Button>
        ) : null}
      </span>
    </>
  );
}

type FunctionName = keyof typeof EXPRESSION_FUNCTIONS;
const FUNCTIONS = Object.keys(EXPRESSION_FUNCTIONS) as FunctionName[];

/** Wireframe D34: what a formula can use, searched by name; the chosen one goes where the caret is. */
function Insert({
  model,
  words,
  self,
  onPick,
}: {
  model: Model;
  words: ModelWords;
  self: string;
  onPick: (text: string) => void;
}) {
  const t = useTranslations("Formula");
  const tm = useTranslations("Map");
  const [open, setOpen] = useState(false);
  const pick = (text: string) => {
    setOpen(false);
    onPick(text);
  };
  const row = (value: string, title: string, code: string, says: string | undefined, text: string) => (
    <CommandItem key={value} value={value} onSelect={() => pick(text)}>
      <span className="grid min-w-0 gap-0.5">
        <span className="truncate">{title}</span>
        <code className="truncate font-mono text-caption text-muted-foreground">{code}</code>
        {says ? <small className="text-caption text-muted-foreground">{says}</small> : null}
      </span>
    </CommandItem>
  );
  const formulas = model.formulas.filter((f) => f.id !== self);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger variant="outline" size="xs">
        <Icon name="plus" />
        {t("insert")}
      </PopoverTrigger>
      <PopoverContent padding="none" align="end">
        <Command surface="popover">
          <CommandInput placeholder={t("search")} />
          <CommandList>
            <CommandEmpty>{t("nothing")}</CommandEmpty>
            <CommandGroup heading={tm("attributes")}>
              {model.attributes.map((a) => row(`a ${a.id}`, words.name(a.id), a.id, undefined, a.id))}
            </CommandGroup>
            {formulas.length ? (
              <CommandGroup heading={tm("kinds.formula")}>
                {formulas.map((f) => row(`f ${f.id}`, words.name(f.id), f.id, undefined, f.id))}
              </CommandGroup>
            ) : null}
            {model.tables?.length ? (
              <CommandGroup heading={t("tables")}>
                {model.tables.flatMap((table) =>
                  table.columns.map((c) => {
                    const text = `lookup(${[table.id, c.id, ...table.keys.map((k) => k.id)].join(", ")})`;
                    return row(`t ${table.id} ${c.id}`, `${calledOf(table)} · ${calledOf(c)}`, text, undefined, text);
                  }),
                )}
              </CommandGroup>
            ) : null}
            <CommandGroup heading={t("functions")}>
              {FUNCTIONS.map((f) => row(`x ${f}`, t(`function.${f}.what`), t(`function.${f}.use`), undefined, `${f}(`))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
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
          <Button onClick={() => setEditing("new")}>{t("add")}</Button>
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
