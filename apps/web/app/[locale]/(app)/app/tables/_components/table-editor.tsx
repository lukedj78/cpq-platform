"use client";

import type { DataTableCell, DataTableColumn, DataTableView } from "@cpq-platform/services";
import { Badge } from "@cpq-platform/ui/components/badge";
import { Button } from "@cpq-platform/ui/components/button";
import { Card, CardContent, CardHeader, CardTitle } from "@cpq-platform/ui/components/card";
import { DescriptionItem, DescriptionList } from "@cpq-platform/ui/components/description-list";
import { Field, FieldError, FieldLabel } from "@cpq-platform/ui/components/field";
import { Icon } from "@cpq-platform/ui/components/icon";
import { Input } from "@cpq-platform/ui/components/input";
import { PageHeader } from "@cpq-platform/ui/components/page-header";
import { ResponsiveDialog } from "@cpq-platform/ui/components/responsive-dialog";
import { Switch } from "@cpq-platform/ui/components/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@cpq-platform/ui/components/table";
import { useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useId, useState, useTransition } from "react";
import { Link, useRouter } from "@/i18n/navigation";
import { cellText, parseNumber, toCsv } from "@/lib/data-table";
import { submitting } from "@/lib/form";
import { productCode } from "@/lib/product-code";
import { saveDataTableAction } from "../actions";
import { useTableFailure } from "./failure";

const isNumber = (c: DataTableColumn) => c.type === "integer" || c.type === "decimal" || c.type === "amount";

/**
 * Board D29: the table's typed columns, its rows (a row opens to change or remove it, «Nuova riga» adds one), the
 * export, and who uses it: the expressions that read it and the versions and drafts that hold it. Saving updates the
 * drafts that hold the table; the published versions keep their rows until the next publish (ADR 0023).
 */
export function TableEditor({ table, pack, canEdit }: { table: DataTableView; pack: string | null; canEdit: boolean }) {
  const t = useTranslations("DataTables");
  const locale = useLocale();
  const router = useRouter();
  const here = `/app/tables/${table.id}`;
  // The row being changed is in the address (?row=3, ?row=new), so each row's first cell is a link that opens it.
  const param = useSearchParams().get("row");
  const n = param === null ? Number.NaN : Number(param);
  const editing = !canEdit
    ? null
    : param === "new"
      ? -1
      : Number.isInteger(n) && n >= 0 && n < table.rows.length
        ? n
        : null;
  const yes = t("yes");
  const no = t("no");

  const exportCsv = () => {
    const blob = new Blob([toCsv(table.columns, table.rows)], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${table.name}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const kinds = ["attribute", "formula", "constraint", "rule", "price"] as const;
  const readers = kinds.flatMap((kind) => {
    const of = table.readers.filter((r) => r.kind === kind);
    if (of.length === 0) return [];
    const ids = [...new Set(of.map((r) => r.id))];
    const products = [...new Set(of.map((r) => productCode(r.productKey)))];
    return [{ kind, text: kind === "attribute" ? `${ids.join(", ")} · ${products.join(", ")}` : ids.join(", ") }];
  });
  // The published versions first, then the drafts that bring the table to the next one (board D29).
  const versions = [
    ...table.products.flatMap((p) => (p.version !== null ? [`${productCode(p.key)} v${p.version}`] : [])),
    ...table.products.flatMap((p) =>
      p.draft !== null ? [t("draftOf", { product: productCode(p.key), number: p.draft })] : [],
    ),
  ];

  return (
    <>
      <PageHeader
        className="max-md:hidden"
        eyebrow={t("eyebrow", { name: table.name, count: table.rows.length })}
        title={table.label}
        status={<Badge variant="neutral">{pack ? t("fromPack", { pack }) : t("own")}</Badge>}
      />
      <ul className="m-0 flex list-none flex-col gap-3.5 p-0 md:hidden">
        {table.rows.map((row, r) => {
          const key = table.columns.flatMap((c, i) =>
            c.key || c.type === "text" ? [cellText(row[i] ?? null, locale, yes, no)] : [],
          );
          const values = table.columns.flatMap((c, i) =>
            !c.key && isNumber(c)
              ? [`${c.label} ${cellText(row[i] ?? null, locale, yes, no, c.type)}${c.unit ? ` ${c.unit}` : ""}`]
              : [],
          );
          const flag = table.columns.findIndex((c) => c.type === "boolean");
          return (
            // biome-ignore lint/suspicious/noArrayIndexKey: rows are positions in the table
            <li key={r}>
              <Card padding="row" render={canEdit ? <Link href={`${here}?row=${r}`} scroll={false} /> : undefined}>
                <span className="flex items-center justify-between gap-2">
                  <span className="grid">
                    <span className="font-label text-body">{key.filter(Boolean).join(" · ")}</span>
                    <small className="text-caption text-muted-foreground">{values.join(" · ")}</small>
                  </span>
                  {flag >= 0 ? <Badge variant={row[flag] ? "success" : "neutral"}>{row[flag] ? yes : no}</Badge> : null}
                </span>
              </Card>
            </li>
          );
        })}
      </ul>
      {canEdit ? (
        <div className="sticky bottom-0 -mx-4 mt-auto -mb-4 flex gap-2 border-t border-border bg-background px-4 pt-3 pb-7 md:hidden">
          <Button size="bar" onClick={() => router.replace(`${here}?row=new`, { scroll: false })}>
            {t("newRow")}
          </Button>
        </div>
      ) : null}
      <div className="flex flex-wrap items-center gap-2.5 max-md:hidden">
        <span className="flex flex-1 flex-wrap gap-1.5">
          {table.columns.map((c) => (
            <Badge key={c.id} variant="neutral">
              {[c.id, t(`type.${c.type}`), ...(c.key ? [t(`role.${c.key}`)] : [])].join(" · ")}
            </Badge>
          ))}
        </span>
        <Button variant="outline" onClick={exportCsv} disabled={table.rows.length === 0}>
          <Icon name="download" />
          {t("export")}
        </Button>
        {canEdit ? (
          <Button variant="outline" render={<Link href={`/app/tables/import?into=${table.id}`} />}>
            <Icon name="upload" />
            {t("importExcel")}
          </Button>
        ) : null}
        {canEdit ? (
          <Button onClick={() => router.replace(`${here}?row=new`, { scroll: false })}>
            <Icon name="plus" />
            {t("newRow")}
          </Button>
        ) : null}
      </div>
      <div className="grid grid-cols-[1.6fr_1fr] items-start gap-5 max-lg:grid-cols-1 max-md:hidden">
        {table.rows.length === 0 ? (
          <Card>
            <CardContent>
              <p className="text-muted-foreground">{t("noRows")}</p>
            </CardContent>
          </Card>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                {table.columns.map((c) => (
                  <TableHead key={c.id} numeric={isNumber(c)}>
                    {c.id}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {table.rows.map((row, r) => (
                <TableRow
                  // biome-ignore lint/suspicious/noArrayIndexKey: rows are positions in the table
                  key={r}
                  linked={canEdit}
                >
                  {table.columns.map((c, i) => (
                    <TableCell key={c.id} numeric={isNumber(c)} mono={c.key !== undefined || isNumber(c)}>
                      {i === 0 && canEdit ? (
                        <Link href={`${here}?row=${r}`} scroll={false} className="text-foreground">
                          {cellText(row[i] ?? null, locale, yes, no, c.type)}
                        </Link>
                      ) : c.type === "boolean" ? (
                        <Badge variant={row[i] ? "success" : "neutral"}>
                          {cellText(row[i] ?? null, locale, yes, no, c.type)}
                        </Badge>
                      ) : (
                        cellText(row[i] ?? null, locale, yes, no, c.type)
                      )}
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
        <Card>
          <CardHeader>
            <CardTitle>{t("usedBy")}</CardTitle>
          </CardHeader>
          <CardContent>
            {readers.length === 0 && versions.length === 0 ? (
              <p className="text-muted-foreground">{t("unused")}</p>
            ) : (
              <DescriptionList>
                {readers.map((r) => (
                  <DescriptionItem key={r.kind} term={t(`reader.${r.kind}`)} mono={false}>
                    {r.text}
                  </DescriptionItem>
                ))}
                {versions.length ? (
                  <DescriptionItem term={t("versionedWith")} mono={false}>
                    {versions.join(" · ")}
                  </DescriptionItem>
                ) : null}
              </DescriptionList>
            )}
          </CardContent>
        </Card>
      </div>
      {editing !== null ? (
        <RowDialog table={table} row={editing} onClose={() => router.replace(here, { scroll: false })} />
      ) : null}
    </>
  );
}

/** A row's cells, one field per column; «Rimuovi» takes it out. Saving saves the whole table. */
function RowDialog({ table, row, onClose }: { table: DataTableView; row: number; onClose: () => void }) {
  const t = useTranslations("DataTables");
  const router = useRouter();
  const id = useId();
  const fail = useTableFailure();
  const current = row >= 0 ? table.rows[row] : undefined;
  const [flags, setFlags] = useState<boolean[]>(table.columns.map((_, i) => current?.[i] === true));
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const save = (rows: DataTableCell[][]) =>
    start(async () => {
      const r = await saveDataTableAction(table.id, { label: table.label, columns: table.columns, rows });
      if (!r.ok) return setError(fail(r));
      onClose();
      router.refresh();
    });

  const submit = (form: FormData) => {
    const cells: DataTableCell[] = [];
    for (const [i, c] of table.columns.entries()) {
      if (c.type === "boolean") {
        cells.push(flags[i] === true);
        continue;
      }
      const text = String(form.get(c.id) ?? "");
      if (c.type === "text") {
        cells.push(text.trim() || null);
        continue;
      }
      const n = parseNumber(text, c.type === "integer");
      if (n === null) return setError(t("errors.number", { column: c.label }));
      cells.push(n);
    }
    setError(null);
    save(row >= 0 ? table.rows.map((r, i) => (i === row ? cells : r)) : [...table.rows, cells]);
  };

  const formId = `${id}-row`;
  return (
    <ResponsiveDialog
      open
      onOpenChange={(open) => (open ? null : onClose())}
      media={<Icon name={row >= 0 ? "pencil" : "plus"} />}
      title={row >= 0 ? t("rowTitle") : t("newRow")}
      size="form"
      footer={
        <>
          {row >= 0 ? (
            <Button variant="outline" disabled={pending} onClick={() => save(table.rows.filter((_, i) => i !== row))}>
              <Icon name="trash" />
              {t("removeRow")}
            </Button>
          ) : null}
          <Button variant="outline" className="max-md:hidden" onClick={onClose}>
            {t("cancel")}
          </Button>
          <Button type="submit" form={formId} disabled={pending}>
            {t("save")}
          </Button>
        </>
      }
    >
      <form id={formId} onSubmit={submitting(submit)} className="flex flex-col gap-3.5">
        {table.columns.map((c, i) =>
          c.type === "boolean" ? (
            <Field key={c.id} orientation="horizontal">
              <Switch
                id={`${id}-${c.id}`}
                checked={flags[i] === true}
                onCheckedChange={(v) => setFlags((f) => f.map((x, j) => (j === i ? v : x)))}
              />
              <FieldLabel htmlFor={`${id}-${c.id}`}>{c.label}</FieldLabel>
            </Field>
          ) : (
            <Field key={c.id}>
              <FieldLabel htmlFor={`${id}-${c.id}`}>{c.unit ? `${c.label} (${c.unit})` : c.label}</FieldLabel>
              <Input
                id={`${id}-${c.id}`}
                name={c.id}
                mono={c.type !== "text" || c.key !== undefined}
                inputMode={c.type === "text" ? undefined : "decimal"}
                required={c.type !== "text" || c.key !== undefined}
                defaultValue={current?.[i] === null || current?.[i] === undefined ? "" : String(current[i])}
              />
            </Field>
          ),
        )}
        {error ? <FieldError>{error}</FieldError> : null}
      </form>
    </ResponsiveDialog>
  );
}
