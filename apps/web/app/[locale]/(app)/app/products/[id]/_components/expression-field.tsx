"use client";

import { type DraftDocument, type DrawingProblem, EXPRESSION_FUNCTIONS } from "@cpq-platform/engine";
import { Button } from "@cpq-platform/ui/components/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@cpq-platform/ui/components/command";
import { Field, FieldDescription, FieldError, FieldLabel } from "@cpq-platform/ui/components/field";
import { Icon } from "@cpq-platform/ui/components/icon";
import { Popover, PopoverContent, PopoverTrigger } from "@cpq-platform/ui/components/popover";
import { Textarea } from "@cpq-platform/ui/components/textarea";
import { useTranslations } from "next-intl";
import { useId, useRef, useState } from "react";
import type { FormulaCheck, FormulaProblem } from "@/lib/model/formula-check";
import { calledOf } from "@/lib/model/names";
import type { ModelWords } from "../editor/_components/use-model-words";

type Model = DraftDocument["model"];

/** Wireframe D7: an expression as text, with what is wrong under it and what it can use a click away. */
export function ExpressionField({
  model,
  words,
  self = "",
  label,
  yields = "number",
  text,
  onChange,
  check: { expr, problem },
}: {
  model: Model;
  words: ModelWords;
  /** The formula being written, which cannot use itself. */
  self?: string;
  label?: string;
  yields?: "number" | "boolean";
  text: string;
  onChange: (text: string) => void;
  check: FormulaCheck;
}) {
  const t = useTranslations("Formula");
  const tm = useTranslations("Map");
  const field = useId();
  const box = useRef<HTMLTextAreaElement>(null);
  // An empty box is not a mistake yet.
  const wrong = problem && text.trim() ? problem : null;
  /** Puts something in the place of a stretch of the text, and the caret after it. */
  const place = (what: string, from: number, to: number) => {
    onChange(text.slice(0, from) + what + text.slice(to));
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

  return (
    <Field data-invalid={wrong ? true : undefined}>
      <span className="flex items-center justify-between gap-2">
        <FieldLabel htmlFor={field}>{label ?? tm("expression")}</FieldLabel>
        <Insert model={model} words={words} self={self} onPick={insert} />
      </span>
      <Textarea
        ref={box}
        id={field}
        variant="ink"
        rows={4}
        spellCheck={false}
        autoCapitalize="off"
        autoCorrect="off"
        aria-invalid={wrong ? true : undefined}
        placeholder={exampleOf(model, yields)}
        value={text}
        onChange={(e) => onChange(e.target.value)}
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
        <FieldDescription>
          {expr ? t("reads", { text: words.expr(expr) }) : t(yields === "number" ? "help" : "helpCondition")}
        </FieldDescription>
      )}
    </Field>
  );
}

/** An expression this model could have, with its own ids. */
function exampleOf(model: Model, yields: "number" | "boolean"): string {
  const [a, b] = model.attributes.flatMap((x) =>
    x.type === "quantity" || x.type === "integer" || x.type === "decimal" ? [x.id] : [],
  );
  if (!a) return yields === "number" ? "2 * 3" : "true";
  if (yields === "boolean") return `${a} > 1000`;
  return b ? `${a} * ${b} / 1_000_000` : `${a} * 2`;
}

/** What is wrong in the text, where, and what could stand there instead. */
export function Wrong({
  problem,
  words,
  onShow,
  onReplace,
}: {
  problem: Omit<FormulaProblem, "code"> & { code: FormulaProblem["code"] | DrawingProblem };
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
export function Insert({
  model,
  words,
  self = "",
  first,
  onPick,
}: {
  model: Model;
  words: ModelWords;
  self?: string;
  /** What comes before the model's own names: a drawing's shapes. */
  first?: { heading: string; items: { id: string; title: string; text: string }[] };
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
            {first ? (
              <CommandGroup heading={first.heading}>
                {first.items.map((x) => row(`s ${x.id}`, x.title, x.text, undefined, x.text))}
              </CommandGroup>
            ) : null}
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
