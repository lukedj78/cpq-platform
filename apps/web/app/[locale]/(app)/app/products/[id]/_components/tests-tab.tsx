"use client";

import type { Status, TestFailure, TestResult } from "@cpq-platform/engine";
import type { EveTestProposal } from "@cpq-platform/services";
import { Badge } from "@cpq-platform/ui/components/badge";
import { Button } from "@cpq-platform/ui/components/button";
import { Field, FieldError, FieldGroup, FieldLabel, FieldLegend, FieldSet } from "@cpq-platform/ui/components/field";
import { Input } from "@cpq-platform/ui/components/input";
import { NativeSelect, NativeSelectOption } from "@cpq-platform/ui/components/native-select";
import { ResponsiveDialog } from "@cpq-platform/ui/components/responsive-dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@cpq-platform/ui/components/table";
import { useLocale, useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { useRouter } from "@/i18n/navigation";
import { formatMinor, minorToInput, toMinor } from "@/lib/model/money";
import { type ActionResult, deleteTestCaseAction, runTestsAction, saveTestCaseAction } from "../../actions";
import type { AttrInfo } from "./condition-builder";
import { ProposedTests } from "./proposed-tests";
import { useStudio } from "./studio-context";
import { TestsViews } from "./tests-views";

type Selection = string | number | boolean | string[];
export interface TestCaseRow {
  id: string;
  name: string;
  selections: Record<string, Selection>;
  expectation: { status?: Status; gross?: string; values?: Record<string, Selection> };
}

const STATUSES: Status[] = ["valid", "validWithWarnings", "incomplete", "invalid"];

/** A test case's values, and what the engine gave where it expected something else, in the words the page uses. */
export function useTestWords() {
  const t = useTranslations("Studio");
  const locale = useLocale();
  const { model, priceLists } = useStudio().draft.document;
  const at = (id: string) => model.attributes.findIndex((a) => a.id === id);
  const values = (all: Record<string, unknown>): string =>
    Object.entries(all)
      .sort(([a], [b]) => at(a) - at(b))
      .map(([id, v]) => {
        const a = model.attributes.find((x) => x.id === id);
        const word = (x: unknown) =>
          typeof x === "boolean"
            ? t(x ? "yes" : "no")
            : ((a && "options" in a ? a.options.find((o) => o.id === x)?.label : undefined) ?? String(x));
        const value = v === undefined ? "—" : (Array.isArray(v) ? v : [v]).map(word).join(", ");
        return `${a?.label ?? id}: ${value}`;
      })
      .join(", ");
  const money = (minor: string) => formatMinor(minor, priceLists[0]?.currency ?? "EUR", locale);
  const got = (f: TestFailure): string => {
    if (f.field === "status") return t(`statuses.${f.actual as Status}`);
    if (f.field === "gross") return /^-?\d+$/.test(String(f.actual)) ? money(String(f.actual)) : t("testNoPrice");
    return f.field === "values" ? values(f.actual as Record<string, unknown>) : String(f.actual);
  };
  return { values, money, got };
}

/** Wireframes E1 (test cases), E2 (test case editor) and a run report in place (E3). */
export function TestsTab({
  tests,
  proposed,
  code,
}: {
  tests: TestCaseRow[];
  proposed: EveTestProposal[];
  code: string;
}) {
  const { got, money } = useTestWords();
  const t = useTranslations("Studio");
  const router = useRouter();
  const { productId, canEdit } = useStudio();
  const [results, setResults] = useState<Map<string, TestResult>>(new Map());
  const [editing, setEditing] = useState<TestCaseRow | "new" | null>(null);
  const [pending, startTransition] = useTransition();

  const run = () =>
    startTransition(async () => {
      const r = await runTestsAction(productId);
      if (r.ok) setResults(new Map(r.data.map((x) => [x.id, x.result])));
    });

  return (
    <div className="flex flex-col gap-4 py-4">
      <TestsViews productId={productId} view="cases" />
      <div className="flex flex-wrap gap-2">
        {canEdit ? <Button onClick={() => setEditing("new")}>{t("add")}</Button> : null}
        <Button variant="outline" disabled={pending || tests.length === 0} onClick={run}>
          {t("runTests")}
        </Button>
        <ProposedTests proposals={proposed} code={code} />
      </div>
      {tests.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("none")}</p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("testName")}</TableHead>
              <TableHead>{t("expectStatus")}</TableHead>
              <TableHead>{t("status.result")}</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {tests.map((tc) => {
              const r = results.get(tc.id);
              return (
                <TableRow key={tc.id}>
                  <TableCell>
                    <div className="flex flex-col">
                      <span className="font-medium">{tc.name}</span>
                      {r && !r.passed ? (
                        <span className="text-sm text-destructive">
                          {t("testGot", { what: r.failures.map(got).join(" · ") })}
                        </span>
                      ) : null}
                    </div>
                  </TableCell>
                  <TableCell>
                    <span className="text-sm">
                      {tc.expectation.status ? t(`statuses.${tc.expectation.status}`) : ""}
                      {tc.expectation.gross ? ` · ${money(tc.expectation.gross)}` : ""}
                    </span>
                  </TableCell>
                  <TableCell>
                    {r ? (
                      <Badge variant={r.passed ? "secondary" : "destructive"}>
                        {r.passed ? t("passed") : t("failed")}
                      </Badge>
                    ) : (
                      <Badge variant="outline">{t("notRun")}</Badge>
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    {canEdit ? (
                      <div className="flex justify-end gap-1">
                        <Button variant="ghost" size="sm" onClick={() => setEditing(tc)}>
                          {t("edit")}
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={pending}
                          onClick={() =>
                            startTransition(async () => {
                              await deleteTestCaseAction(productId, tc.id);
                              router.refresh();
                            })
                          }
                        >
                          {t("remove")}
                        </Button>
                      </div>
                    ) : null}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      )}
      {editing ? (
        <TestCaseDialog
          testCase={editing === "new" ? null : editing}
          save={(input) => saveTestCaseAction(productId, input, editing === "new" ? undefined : editing.id)}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            setResults(new Map());
            router.refresh();
          }}
        />
      ) : null}
    </div>
  );
}

export function TestCaseDialog({
  testCase,
  save: send,
  onClose,
  onSaved,
}: {
  testCase: TestCaseRow | null;
  save: (input: Omit<TestCaseRow, "id">) => Promise<ActionResult<unknown>>;
  onClose: () => void;
  onSaved: () => void;
}) {
  const t = useTranslations("Studio");
  const attributes = useStudio().draft.document.model.attributes as AttrInfo[];
  const [name, setName] = useState(testCase?.name ?? "");
  const [selections, setSelections] = useState<Record<string, string>>(
    Object.fromEntries(Object.entries(testCase?.selections ?? {}).map(([k, v]) => [k, String(v)])),
  );
  const [status, setStatus] = useState<Status | "">(testCase?.expectation.status ?? "valid");
  const [gross, setGross] = useState(testCase?.expectation.gross ? minorToInput(testCase.expectation.gross) : "");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const typed = (a: AttrInfo, v: string): Selection =>
    a.type === "boolean"
      ? v === "true"
      : a.type === "multiEnum"
        ? [v]
        : a.options || a.type === "string"
          ? v
          : Number(v);

  function save() {
    const grossMinor = gross.trim() ? toMinor(gross) : undefined;
    if (grossMinor === null) return setError(t("expectGross"));
    const input = {
      name: name.trim(),
      selections: Object.fromEntries(
        attributes.filter((a) => selections[a.id]).map((a) => [a.id, typed(a, selections[a.id] as string)]),
      ),
      expectation: {
        // The form has no field for the values a case expects: they stay as they were.
        ...(testCase?.expectation.values ? { values: testCase.expectation.values } : {}),
        ...(status ? { status } : {}),
        ...(grossMinor ? { gross: grossMinor } : {}),
      },
    };
    startTransition(async () => {
      const r = await send(input);
      if (!r.ok) return setError(r.message);
      onSaved();
    });
  }

  return (
    <ResponsiveDialog open onOpenChange={(open) => (open ? null : onClose())} title={t("testTitle")}>
      <form
        className="pb-4"
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        <FieldGroup>
          <Field>
            <FieldLabel htmlFor="test-name">{t("testName")}</FieldLabel>
            <Input id="test-name" required value={name} onChange={(e) => setName(e.target.value)} />
          </Field>
          <FieldSet>
            <FieldLegend variant="label">{t("selections")}</FieldLegend>
            <div className="grid grid-cols-2 gap-2">
              {attributes.map((a) => (
                <Field key={a.id}>
                  <FieldLabel htmlFor={`sel-${a.id}`}>{a.label ?? a.id}</FieldLabel>
                  {a.options || a.type === "boolean" ? (
                    <NativeSelect
                      id={`sel-${a.id}`}
                      value={selections[a.id] ?? ""}
                      onChange={(e) => setSelections({ ...selections, [a.id]: e.target.value })}
                    >
                      <NativeSelectOption value="">{t("anyValue")}</NativeSelectOption>
                      {(
                        a.options ?? [
                          { id: "true", label: t("yes") },
                          { id: "false", label: t("no") },
                        ]
                      ).map((o) => (
                        <NativeSelectOption key={o.id} value={o.id}>
                          {o.label ?? o.id}
                        </NativeSelectOption>
                      ))}
                    </NativeSelect>
                  ) : (
                    <Input
                      id={`sel-${a.id}`}
                      inputMode={a.type === "string" ? "text" : "decimal"}
                      placeholder={t("anyValue")}
                      value={selections[a.id] ?? ""}
                      onChange={(e) => setSelections({ ...selections, [a.id]: e.target.value })}
                    />
                  )}
                </Field>
              ))}
            </div>
          </FieldSet>
          <div className="grid grid-cols-2 gap-2">
            <Field>
              <FieldLabel htmlFor="test-status">{t("expectStatus")}</FieldLabel>
              <NativeSelect id="test-status" value={status} onChange={(e) => setStatus(e.target.value as Status | "")}>
                <NativeSelectOption value="">{t("anyValue")}</NativeSelectOption>
                {STATUSES.map((s) => (
                  <NativeSelectOption key={s} value={s}>
                    {t(`statuses.${s}`)}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            </Field>
            <Field data-invalid={error ? true : undefined}>
              <FieldLabel htmlFor="test-gross">{t("expectGross")}</FieldLabel>
              <Input id="test-gross" inputMode="decimal" value={gross} onChange={(e) => setGross(e.target.value)} />
              {error ? <FieldError>{error}</FieldError> : null}
            </Field>
          </div>
          <Button type="submit" disabled={pending || !name.trim()}>
            {pending ? t("saving") : t("save")}
          </Button>
        </FieldGroup>
      </form>
    </ResponsiveDialog>
  );
}
