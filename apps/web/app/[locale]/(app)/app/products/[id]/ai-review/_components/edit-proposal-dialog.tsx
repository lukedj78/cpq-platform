"use client";

import type { DraftDocument, ModelCommand } from "@cpq-platform/engine";
import { Button } from "@cpq-platform/ui/components/button";
import { Field, FieldError, FieldGroup, FieldLabel } from "@cpq-platform/ui/components/field";
import { Input } from "@cpq-platform/ui/components/input";
import { ResponsiveDialog } from "@cpq-platform/ui/components/responsive-dialog";
import { useTranslations } from "next-intl";
import { useDeferredValue, useId, useMemo, useState } from "react";
import { checkFormula, modelBeside } from "@/lib/model/formula-check";
import { minorToInput, toMinor } from "@/lib/model/money";
import { editable, withEdit } from "@/lib/model/proposed";
import { ExpressionField } from "../../_components/expression-field";
import { useModelWords } from "../../editor/_components/use-model-words";

/** «Modifica» on board F3: a proposal's name, condition and figures, put right before it is accepted. */
export function EditProposalDialog({
  title,
  command,
  document,
  onClose,
  onAccept,
}: {
  title: string;
  command: ModelCommand;
  /** The draft with every open proposal in it: what an expression can name. */
  document: DraftDocument;
  onClose: () => void;
  onAccept: (command: ModelCommand) => void;
}) {
  const t = useTranslations("AiReview");
  const field = useId();
  const { model } = document;
  const words = useModelWords(model);
  const was = useMemo(() => editable(command), [command]);
  const self = command.type.startsWith("formula.") && "formula" in command ? command.formula.id : "";
  const [label, setLabel] = useState(was?.label ?? "");
  const [text, setText] = useState(was?.expression?.text ?? "");
  const [min, setMin] = useState(was?.min?.toString() ?? "");
  const [max, setMax] = useState(was?.max?.toString() ?? "");
  const [amount, setAmount] = useState(was?.amount === undefined ? "" : minorToInput(was.amount));
  const settled = useDeferredValue(text);
  const beside = useMemo(() => modelBeside(model, self), [model, self]);
  const check = useMemo(
    () => checkFormula(model, beside, self, settled, was?.expression?.yields ?? "number"),
    [model, beside, self, settled, was],
  );
  const number = (s: string) => (s.trim() === "" ? Number.NaN : Number(s.replace(",", ".")));
  const range = was?.min !== undefined;
  const rangeOk = !range || number(min) <= number(max);
  const minor = was?.amount === undefined ? undefined : toMinor(amount);
  const ok = rangeOk && minor !== null && (!was?.expression || (check.expr !== undefined && settled === text));

  return (
    <ResponsiveDialog open onOpenChange={(open) => !open && onClose()} title={t("editTitle", { title })}>
      <FieldGroup>
        {was ? (
          <>
            <Field>
              <FieldLabel htmlFor={`${field}-label`}>{t("fields.label")}</FieldLabel>
              <Input id={`${field}-label`} value={label} onChange={(e) => setLabel(e.target.value)} />
            </Field>
            {was.expression ? (
              <ExpressionField
                model={model}
                words={words}
                self={self}
                yields={was.expression.yields}
                text={text}
                onChange={setText}
                check={check}
              />
            ) : null}
            {range ? (
              <div className="grid grid-cols-2 gap-3">
                <Field data-invalid={rangeOk ? undefined : true}>
                  <FieldLabel htmlFor={`${field}-min`}>{t("fields.min")}</FieldLabel>
                  <Input id={`${field}-min`} inputMode="decimal" value={min} onChange={(e) => setMin(e.target.value)} />
                </Field>
                <Field data-invalid={rangeOk ? undefined : true}>
                  <FieldLabel htmlFor={`${field}-max`}>{t("fields.max")}</FieldLabel>
                  <Input id={`${field}-max`} inputMode="decimal" value={max} onChange={(e) => setMax(e.target.value)} />
                </Field>
                {rangeOk ? null : <FieldError className="col-span-2">{t("fields.badRange")}</FieldError>}
              </div>
            ) : null}
            {was.amount === undefined ? null : (
              <Field data-invalid={minor === null ? true : undefined}>
                <FieldLabel htmlFor={`${field}-amount`}>{t("fields.amount")}</FieldLabel>
                <Input
                  id={`${field}-amount`}
                  inputMode="decimal"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                />
                {minor === null ? <FieldError>{t("fields.badAmount")}</FieldError> : null}
              </Field>
            )}
          </>
        ) : (
          <p className="text-muted-foreground">{t("nothingToEdit")}</p>
        )}
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            {t("cancel")}
          </Button>
          <Button
            disabled={!was || !ok}
            onClick={() =>
              onAccept(
                withEdit(command, {
                  label: label.trim(),
                  expr: check.expr,
                  ...(range ? { min: number(min), max: number(max) } : {}),
                  ...(minor ? { amount: minor } : {}),
                }),
              )
            }
          >
            {t("acceptEdited")}
          </Button>
        </div>
      </FieldGroup>
    </ResponsiveDialog>
  );
}
