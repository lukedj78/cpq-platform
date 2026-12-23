"use client";

import type { DataTableColumn } from "@cpq-platform/services";
import { Button } from "@cpq-platform/ui/components/button";
import { Field, FieldError, FieldLabel } from "@cpq-platform/ui/components/field";
import { Icon } from "@cpq-platform/ui/components/icon";
import { Input } from "@cpq-platform/ui/components/input";
import { NativeSelect, NativeSelectOption } from "@cpq-platform/ui/components/native-select";
import { ResponsiveDialog } from "@cpq-platform/ui/components/responsive-dialog";
import { useTranslations } from "next-intl";
import { useId, useState, useTransition } from "react";
import { useRouter } from "@/i18n/navigation";
import { nameOf } from "@/lib/data-table";
import { submitting } from "@/lib/form";
import { createDataTableAction } from "../actions";
import { useTableFailure } from "./failure";

type Draft = { label: string; type: DataTableColumn["type"]; role: "value" | "exact" | "upTo" };

const TYPES: DataTableColumn["type"][] = ["text", "integer", "decimal", "amount", "boolean"];

/**
 * D18's «Nuova tabella»: its name, the name the model reads it by and its columns, each a key or a value. The rows
 * are written on D29 (or imported from Excel).
 */
export function NewDataTableButton({ names }: { names: string[] }) {
  const t = useTranslations("DataTables");
  const router = useRouter();
  const id = useId();
  const fail = useTableFailure();
  const [open, setOpen] = useState(false);
  const [label, setLabel] = useState("");
  const [name, setName] = useState<string | null>(null);
  const [columns, setColumns] = useState<Draft[]>([
    { label: t("defaultKey"), type: "text", role: "exact" },
    { label: t("defaultValue"), type: "decimal", role: "value" },
  ]);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const modelName = name ?? nameOf(label);
  const set = (i: number, patch: Partial<Draft>) =>
    setColumns((cs) => cs.map((c, j) => (j === i ? { ...c, ...patch } : c)));

  const submit = () => {
    if (names.includes(modelName)) return setError(t("errors.taken"));
    setError(null);
    start(async () => {
      const r = await createDataTableAction({
        label,
        name: modelName,
        columns: columns.map((c) => ({
          id: nameOf(c.label),
          label: c.label.trim(),
          type: c.type,
          ...(c.role === "value" ? {} : { key: c.role }),
        })),
        rows: [],
      });
      if (!r.ok) return setError(fail(r));
      setOpen(false);
      router.push(`/app/tables/${r.id}`);
    });
  };

  return (
    <>
      <Button onClick={() => setOpen(true)}>
        <Icon name="plus" />
        {t("new")}
      </Button>
      {open ? (
        <ResponsiveDialog
          open={open}
          onOpenChange={setOpen}
          media={<Icon name="table" />}
          title={t("newTitle")}
          description={t("newDescription")}
          size="wide"
          footer={
            <>
              <Button variant="outline" className="max-md:hidden" onClick={() => setOpen(false)}>
                {t("cancel")}
              </Button>
              <Button type="submit" form={`${id}-form`} disabled={pending}>
                {t("create")}
              </Button>
            </>
          }
        >
          <form id={`${id}-form`} onSubmit={submitting(submit)} className="flex flex-col gap-3.5">
            <div className="grid grid-cols-2 gap-3.5 max-md:grid-cols-1">
              <Field>
                <FieldLabel htmlFor={`${id}-label`}>{t("label")}</FieldLabel>
                <Input
                  id={`${id}-label`}
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                  required
                  maxLength={120}
                  placeholder={t("labelHint")}
                />
              </Field>
              <Field>
                <FieldLabel htmlFor={`${id}-name`}>{t("name")}</FieldLabel>
                <Input
                  id={`${id}-name`}
                  mono
                  value={modelName}
                  onChange={(e) => setName(e.target.value)}
                  required
                  pattern="[a-z][a-z0-9_]*"
                  maxLength={64}
                />
              </Field>
            </div>
            <FieldLabel>{t("columns")}</FieldLabel>
            {columns.map((c, i) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: columns have no id until named
              <div key={i} className="grid grid-cols-[1fr_9rem_10rem_auto] items-center gap-2 max-md:grid-cols-2">
                <Input
                  aria-label={t("columnLabel", { n: i + 1 })}
                  value={c.label}
                  onChange={(e) => set(i, { label: e.target.value })}
                  required
                  maxLength={120}
                />
                <NativeSelect
                  aria-label={t("columnType", { n: i + 1 })}
                  value={c.type}
                  onChange={(e) => set(i, { type: e.target.value as Draft["type"] })}
                >
                  {TYPES.map((type) => (
                    <NativeSelectOption key={type} value={type}>
                      {t(`type.${type}`)}
                    </NativeSelectOption>
                  ))}
                </NativeSelect>
                <NativeSelect
                  aria-label={t("columnRole", { n: i + 1 })}
                  value={c.role}
                  onChange={(e) => set(i, { role: e.target.value as Draft["role"] })}
                >
                  <NativeSelectOption value="value">{t("role.value")}</NativeSelectOption>
                  <NativeSelectOption value="exact">{t("role.exact")}</NativeSelectOption>
                  <NativeSelectOption value="upTo">{t("role.upTo")}</NativeSelectOption>
                </NativeSelect>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={t("removeColumn", { n: i + 1 })}
                  disabled={columns.length === 1}
                  onClick={() => setColumns((cs) => cs.filter((_, j) => j !== i))}
                >
                  <Icon name="trash" />
                </Button>
              </div>
            ))}
            <Button
              variant="outline"
              className="self-start"
              onClick={() => setColumns((cs) => [...cs, { label: "", type: "decimal", role: "value" }])}
            >
              <Icon name="plus" />
              {t("addColumn")}
            </Button>
            {error ? <FieldError>{error}</FieldError> : null}
          </form>
        </ResponsiveDialog>
      ) : null}
    </>
  );
}
