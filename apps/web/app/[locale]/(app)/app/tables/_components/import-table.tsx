"use client";

import type { DataTableColumn } from "@cpq-platform/services";
import { Alert, AlertDescription, AlertTitle } from "@cpq-platform/ui/components/alert";
import { Badge } from "@cpq-platform/ui/components/badge";
import { Button } from "@cpq-platform/ui/components/button";
import { Card, CardContent, CardHeader, CardTitle } from "@cpq-platform/ui/components/card";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@cpq-platform/ui/components/empty";
import { FieldError } from "@cpq-platform/ui/components/field";
import { Icon } from "@cpq-platform/ui/components/icon";
import { Input } from "@cpq-platform/ui/components/input";
import { NativeSelect, NativeSelectOption } from "@cpq-platform/ui/components/native-select";
import { PageHeader } from "@cpq-platform/ui/components/page-header";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@cpq-platform/ui/components/table";
import { useLocale, useTranslations } from "next-intl";
import { useRef, useState, useTransition } from "react";
import { FramePage } from "@/components/app/app-frame";
import { useRouter } from "@/i18n/navigation";
import { cellText, nameOf } from "@/lib/data-table";
import { applyPlan, type ColumnPlan, planColumns, readCell, type SheetCell } from "@/lib/table-import";
import { createDataTableAction, saveDataTableAction } from "../actions";
import { useTableFailure } from "./failure";

type Sheet = { file: string; sheet: string; header: SheetCell[]; body: SheetCell[][] };
type Into = { id: string; name: string; label: string; columns: DataTableColumn[] };

/** The choices for a sheet column's type, as D19's chips read them («testo · chiave», «decimale»). */
const KINDS = ["text-key", "text", "integer", "decimal", "amount", "boolean", "skip"] as const;
type Kind = (typeof KINDS)[number];
const kindOf = (p: ColumnPlan): Kind => (p.skip ? "skip" : p.type === "text" && p.key ? "text-key" : p.type);

/**
 * Board D19: the sheet's columns, each led to a field of the table with its type; a preview of the first rows; the rows
 * that cannot be read, named by their sheet number and left out. Nothing is saved until «Importa». Into a table that
 * exists (`into`), each sheet column picks one of the table's columns, and the sheet's rows take the place of its own.
 */
export function ImportTable({ names, into }: { names: string[]; into: Into | null }) {
  const back = into ? `/app/tables/${into.id}` : "/app/tables";
  const t = useTranslations("DataTables");
  const locale = useLocale();
  const router = useRouter();
  const fail = useTableFailure();
  const input = useRef<HTMLInputElement>(null);
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const [plan, setPlan] = useState<ColumnPlan[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const read = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    try {
      const { default: readExcelFile } = await import("read-excel-file/browser");
      const [first] = await readExcelFile(file);
      if (!first || first.data.length < 2) return setError(t("errors.emptySheet"));
      const [header = [], ...body] = first.data as SheetCell[][];
      setSheet({ file: file.name, sheet: first.sheet, header, body });
      const guessed = planColumns(header, body);
      setPlan(
        into
          ? guessed.map((p): ColumnPlan => {
              if (p.skip) return p;
              const match = into.columns.find((c) => c.id === p.id || c.label.toLowerCase() === p.label.toLowerCase());
              return match ? { ...match, key: match.key } : { skip: true };
            })
          : guessed,
      );
    } catch {
      setError(t("errors.notExcel"));
    }
  };

  const result = sheet ? applyPlan(plan, sheet.body) : null;
  const setKind = (i: number, kind: Kind) =>
    setPlan((ps) =>
      ps.map((p, j) => {
        if (j !== i) return p;
        const label = String(sheet?.header[i] ?? "").trim() || `colonna ${i + 1}`;
        const base = p.skip ? { id: nameOf(label), label } : { id: p.id, label: p.label };
        if (kind === "skip") return { skip: true };
        return kind === "text-key" ? { ...base, type: "text", key: "exact" } : { ...base, type: kind };
      }),
    );
  const setTarget = (i: number, id: string) =>
    setPlan((ps) =>
      ps.map((p, j) => {
        if (j !== i) return p;
        const c = into?.columns.find((x) => x.id === id);
        return c ? { ...c } : { skip: true };
      }),
    );

  const save = () => {
    if (!sheet || !result) return;
    setError(null);
    start(async () => {
      if (into) {
        const missing = into.columns.filter((c) => !result.columns.some((x) => x.id === c.id));
        if (missing.length) return setError(t("errors.unmapped", { columns: missing.map((c) => c.id).join(", ") }));
        const order = into.columns.map((c) => result.columns.findIndex((x) => x.id === c.id));
        const r = await saveDataTableAction(into.id, {
          label: into.label,
          columns: into.columns,
          rows: result.rows.map((row) => order.map((i) => row[i] ?? null)),
        });
        if (!r.ok) return setError(fail(r));
        return router.push(`/app/tables/${into.id}`);
      }
      let name = nameOf(sheet.sheet);
      for (let n = 2; names.includes(name); n++) name = `${nameOf(sheet.sheet)}_${n}`;
      const r = await createDataTableAction({ name, label: sheet.sheet, columns: result.columns, rows: result.rows });
      if (!r.ok) return setError(fail(r));
      router.push(`/app/tables/${r.id}`);
    });
  };

  const picker = (
    <input
      ref={input}
      type="file"
      hidden
      accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
      onChange={(e) => void read(e.target.files?.[0])}
    />
  );

  if (!sheet || !result)
    return (
      <>
        <FramePage crumb={t("importCrumb")} title={t("importCrumb")} back={back} />
        <PageHeader
          className="max-md:hidden"
          title={into ? t("importInto", { name: into.label }) : t("importTitle")}
          description={t("importDescription")}
        />
        <Empty>
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Icon name="upload" />
            </EmptyMedia>
            <EmptyTitle>{t("chooseTitle")}</EmptyTitle>
            <EmptyDescription>{t("chooseDescription")}</EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button onClick={() => input.current?.click()}>
              <Icon name="upload" />
              {t("chooseFile")}
            </Button>
            {error ? <FieldError>{error}</FieldError> : null}
          </EmptyContent>
        </Empty>
        {picker}
      </>
    );

  // The sheet's first rows as they will be read; a cell that cannot be is shown as written, in red (D19: «n.d.»).
  const used = plan.flatMap((p, i) => (p.skip ? [] : [{ p, i }]));
  const preview = sheet.body
    .filter((line) => line.some((c) => c !== null && c !== undefined && String(c).trim() !== ""))
    .slice(0, 3)
    .map((line) => used.map(({ p, i }) => ({ raw: line[i], cell: readCell(line[i], p.type) })));
  const skipped = result.skipped.length;
  // «Righe 31 e 44: «Costo €/m» non si legge come decimale.», a sentence per column, then what to do.
  const list = new Intl.ListFormat(locale, { type: "conjunction" });
  const problems = [
    ...[...new Set(result.skipped.flatMap((x) => x.columns))].map((column) => {
      const rows = result.skipped.filter((x) => x.columns.includes(column)).map((x) => String(x.row));
      const p = plan.find((x) => !x.skip && x.label === column);
      return t("rowsProblem", {
        count: rows.length,
        rows: list.format(rows.slice(0, 8)),
        column,
        kind: p && !p.skip ? t(`kind.${kindOf(p)}`) : "",
      });
    }),
    t("skipOrFix"),
  ].join(" ");
  const kindShort = (p: ColumnPlan) => (p.skip ? t("kind.skip") : p.key ? t("role.exact") : t(`type.${p.type}`));
  return (
    <>
      <FramePage crumb={t("importCrumb")} title={t("importFilePhone", { file: sheet.file })} back={back} />
      {skipped ? (
        <Alert variant="warning" appearance="soft" className="md:hidden">
          <Icon name="triangle-alert" />
          <AlertTitle>{t("toFix", { count: skipped })}</AlertTitle>
          <AlertDescription>{problems}</AlertDescription>
        </Alert>
      ) : null}
      <ul className="m-0 flex list-none flex-col gap-3.5 p-0 md:hidden">
        {sheet.header.map((h, i) => {
          const p = plan[i] ?? { skip: true };
          return (
            // biome-ignore lint/suspicious/noArrayIndexKey: sheet columns are positions
            <li key={i}>
              <Card padding="row">
                <span className="flex items-center justify-between gap-2">
                  <span className="grid">
                    <span className="font-label text-body">{String(h ?? "")}</span>
                    <small className="text-caption text-muted-foreground">{p.skip ? "" : `→ ${p.id}`}</small>
                  </span>
                  <Badge variant="neutral">{kindShort(p)}</Badge>
                </span>
              </Card>
            </li>
          );
        })}
      </ul>
      <PageHeader
        className="max-md:hidden"
        title={t("importFile", { file: sheet.file })}
        description={t("importLead")}
        status={<Badge variant="neutral">{t("sheetRows", { sheet: sheet.sheet, count: sheet.body.length })}</Badge>}
      />
      <div className="grid grid-cols-[1fr_1.2fr] items-start gap-6 max-lg:grid-cols-1 max-md:hidden">
        <Card>
          <CardHeader>
            <CardTitle>{t("columns")}</CardTitle>
          </CardHeader>
          <CardContent gap="sm" className="flex flex-col">
            {sheet.header.map((h, i) => {
              const p = plan[i] ?? { skip: true };
              const bad = result.skipped.filter((s) => !p.skip && s.columns.includes(p.label)).length;
              return (
                // biome-ignore lint/suspicious/noArrayIndexKey: sheet columns are positions
                <div key={i} className="grid grid-cols-[1fr_auto_1fr_9rem] items-center gap-2.5 max-md:grid-cols-1">
                  <span className="font-mono text-label">{String(h ?? "")}</span>
                  <Icon name="arrow-right" className="max-md:hidden" />
                  {into ? (
                    <NativeSelect
                      aria-label={t("fieldOf", { column: String(h ?? "") })}
                      value={p.skip ? "" : p.id}
                      onChange={(e) => setTarget(i, e.target.value)}
                    >
                      <NativeSelectOption value="">{t("kind.skip")}</NativeSelectOption>
                      {into.columns.map((c) => (
                        <NativeSelectOption key={c.id} value={c.id}>
                          {c.id}
                        </NativeSelectOption>
                      ))}
                    </NativeSelect>
                  ) : (
                    <Input
                      aria-label={t("fieldOf", { column: String(h ?? "") })}
                      mono
                      disabled={p.skip}
                      value={p.skip ? "" : p.id}
                      onChange={(e) =>
                        setPlan((ps) => ps.map((x, j) => (j === i && !x.skip ? { ...x, id: e.target.value } : x)))
                      }
                    />
                  )}
                  {into ? (
                    <Badge variant={bad ? "warning" : "neutral"}>
                      {bad ? t("badRows", { count: bad }) : p.skip ? t("kind.skip") : t(`kind.${kindOf(p)}`)}
                    </Badge>
                  ) : (
                    <NativeSelect
                      aria-label={t("typeOf", { column: String(h ?? "") })}
                      value={kindOf(p)}
                      onChange={(e) => setKind(i, e.target.value as Kind)}
                    >
                      {KINDS.map((k) => (
                        <NativeSelectOption key={k} value={k}>
                          {t(`kind.${k}`)}
                        </NativeSelectOption>
                      ))}
                    </NativeSelect>
                  )}
                </div>
              );
            })}
          </CardContent>
        </Card>
        <div className="flex flex-col gap-3">
          {skipped ? (
            <Alert variant="warning" appearance="soft">
              <Icon name="triangle-alert" />
              <AlertTitle>{t("toFix", { count: skipped })}</AlertTitle>
              <AlertDescription>{problems}</AlertDescription>
            </Alert>
          ) : null}
          {result.columns.length ? (
            <Table>
              <TableHeader>
                <TableRow>
                  {result.columns.map((c) => (
                    <TableHead key={c.id} numeric={c.type !== "text" && c.type !== "boolean"}>
                      {c.id}
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {preview.map((row, r) => (
                  // biome-ignore lint/suspicious/noArrayIndexKey: preview rows are positions
                  <TableRow key={r}>
                    {result.columns.map((c, i) => {
                      const v = row[i];
                      return (
                        <TableCell
                          key={c.id}
                          numeric={c.type !== "text" && c.type !== "boolean"}
                          mono={c.type !== "text" || c.key !== undefined}
                        >
                          {v?.cell === undefined ? (
                            <span className="text-destructive">{String(v?.raw ?? "")}</span>
                          ) : (
                            cellText(v.cell, locale, t("yes"), t("no"), c.type)
                          )}
                        </TableCell>
                      );
                    })}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : null}
        </div>
      </div>
      {error ? <FieldError>{error}</FieldError> : null}
      <div className="flex justify-end gap-2 max-md:hidden">
        <Button variant="outline" onClick={() => router.push(back)}>
          {t("cancel")}
        </Button>
        <Button disabled={pending || result.rows.length === 0} onClick={save}>
          <Icon name="upload" />
          {skipped
            ? t("importSkipping", { skipped, count: result.rows.length })
            : t("importRows", { count: result.rows.length })}
        </Button>
      </div>
      <div className="sticky bottom-0 -mx-4 mt-auto -mb-4 flex gap-2 border-t border-border bg-background px-4 pt-3 pb-7 md:hidden">
        <Button size="bar" variant="outline" onClick={() => router.push(back)}>
          {t("cancel")}
        </Button>
        <Button size="bar" disabled={pending || result.rows.length === 0} onClick={save}>
          {t("importCount", { count: result.rows.length })}
        </Button>
      </div>
      {picker}
    </>
  );
}
