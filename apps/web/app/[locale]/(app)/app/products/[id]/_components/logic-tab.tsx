"use client";

import { type Expr, type LocalizedText, textIn, withTextIn } from "@cpq-platform/engine";
import { Badge } from "@cpq-platform/ui/components/badge";
import { Button } from "@cpq-platform/ui/components/button";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@cpq-platform/ui/components/field";
import { Input } from "@cpq-platform/ui/components/input";
import { NativeSelect, NativeSelectOption } from "@cpq-platform/ui/components/native-select";
import { ResponsiveDialog } from "@cpq-platform/ui/components/responsive-dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@cpq-platform/ui/components/table";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import {
  type ConditionGroup,
  constraintFromExpr,
  constraintToExpr,
  groupFromExpr,
  groupToExpr,
} from "@/lib/model/conditions";
import { toKey } from "@/lib/model/keys";
import { type AttrInfo, ConditionBuilder } from "./condition-builder";
import { useStudio } from "./studio-context";

type Action =
  | { do: "require" | "exclude"; attr: string; values: (string | boolean)[] }
  | { do: "setDefault"; attr: string; value: string | number | boolean }
  | { do: "hide"; attr: string };
export interface Rule {
  id: string;
  module?: string;
  priority: number;
  when: Expr;
  actions: Action[];
  message?: LocalizedText;
}
export interface Constraint {
  id: string;
  module?: string;
  severity: "hard" | "soft";
  expr: Expr;
  message: LocalizedText;
}

const empty: ConditionGroup = { join: "all", conditions: [] };

/** Wireframe D24 with the D6 builder: Rules (if X then do Y) and Constraints (must always hold). */
export function LogicTab({ kind }: { kind: "rules" | "constraints" }) {
  const t = useTranslations("Studio");
  const locale = useLocale();
  const { draft, canEdit, apply, pending } = useStudio();
  const model = draft.document.model;
  const attributes = model.attributes as AttrInfo[];
  const rows = (kind === "rules" ? model.rules : model.constraints) as (Rule | Constraint)[];
  const [editing, setEditing] = useState<Rule | Constraint | "new" | null>(null);
  const noun = kind === "rules" ? "rule" : "constraint";

  return (
    <div className="flex flex-col gap-4 py-4">
      {canEdit ? (
        <div>
          <Button disabled={attributes.length === 0} onClick={() => setEditing("new")}>
            {t("add")}
          </Button>
        </div>
      ) : null}
      {rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("none")}</p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("id")}</TableHead>
              <TableHead>{kind === "rules" ? t("action") : t("severity")}</TableHead>
              <TableHead>{t("message")}</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((r) => (
              <TableRow key={r.id}>
                <TableCell>
                  <code className="font-mono text-sm">{r.id}</code>
                </TableCell>
                <TableCell>
                  {"actions" in r ? (
                    r.actions.map((a) => (
                      <Badge key={`${a.do}-${a.attr}`} variant="outline">
                        {t(`actions.${a.do}`)} {a.attr}
                      </Badge>
                    ))
                  ) : (
                    <Badge variant={r.severity === "hard" ? "destructive" : "outline"}>
                      {t(`severities.${r.severity}`)}
                    </Badge>
                  )}
                </TableCell>
                <TableCell>
                  <span className="text-sm text-muted-foreground">{textIn(r.message, locale) ?? ""}</span>
                </TableCell>
                <TableCell className="text-right">
                  {canEdit ? (
                    <div className="flex justify-end gap-1">
                      <Button variant="ghost" size="sm" onClick={() => setEditing(r)}>
                        {t("edit")}
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={pending}
                        onClick={() => void apply({ type: `${noun}.remove`, id: r.id })}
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
      {editing && kind === "rules" ? (
        <RuleDialog
          rule={editing === "new" ? null : (editing as Rule)}
          attributes={attributes}
          onClose={() => setEditing(null)}
          onSave={async (rule) => {
            if (await apply({ type: editing === "new" ? "rule.add" : "rule.update", rule })) setEditing(null);
          }}
        />
      ) : null}
      {editing && kind === "constraints" ? (
        <ConstraintDialog
          constraint={editing === "new" ? null : (editing as Constraint)}
          attributes={attributes}
          onClose={() => setEditing(null)}
          onSave={async (constraint) => {
            if (await apply({ type: editing === "new" ? "constraint.add" : "constraint.update", constraint }))
              setEditing(null);
          }}
        />
      ) : null}
    </div>
  );
}

export function RuleDialog({
  rule,
  attributes,
  onClose,
  onSave,
}: {
  rule: Rule | null;
  attributes: AttrInfo[];
  onClose: () => void;
  onSave: (r: Rule) => Promise<void>;
}) {
  const t = useTranslations("Studio");
  const { pending } = useStudio();
  const parsed = rule ? groupFromExpr(rule.when) : empty;
  const first = rule?.actions[0];
  const [name, setName] = useState(rule?.id ?? "");
  const [when, setWhen] = useState<ConditionGroup>(parsed ?? empty);
  const [doWhat, setDo] = useState<Action["do"]>(first?.do ?? "require");
  const [attr, setAttr] = useState(first?.attr ?? attributes[0]?.id ?? "");
  const [value, setValue] = useState<string>(
    first && "values" in first ? String(first.values[0]) : first && "value" in first ? String(first.value) : "",
  );
  const [priority, setPriority] = useState(String(rule?.priority ?? 0));
  const locale = useLocale();
  const [message, setMessage] = useState(textIn(rule?.message, locale) ?? "");
  const id = rule?.id ?? toKey(name);
  const target = attributes.find((a) => a.id === attr);

  const typed = (v: string): string | number | boolean =>
    target?.type === "boolean" ? v === "true" : target?.options ? v : Number(v);
  // The form shows one value: a Rule that lists several keeps them all until the action itself changes.
  const untouched =
    first !== undefined &&
    first.do === doWhat &&
    first.attr === attr &&
    value === ("values" in first ? String(first.values[0]) : "value" in first ? String(first.value) : "");
  const action = (): Action =>
    untouched
      ? first
      : doWhat === "hide"
        ? { do: "hide", attr }
        : doWhat === "setDefault"
          ? { do: "setDefault", attr, value: typed(value) }
          : { do: doWhat, attr, values: [typed(value) as string | boolean] };

  return (
    <ResponsiveDialog open onOpenChange={(open) => (open ? null : onClose())} title={t("ruleTitle")}>
      {parsed === null ? (
        <p className="pb-4 text-sm text-muted-foreground">{t("complex")}</p>
      ) : (
        <form
          className="pb-4"
          onSubmit={(e) => {
            e.preventDefault();
            void onSave({
              ...(rule?.module ? { module: rule.module } : {}),
              id,
              priority: Number(priority),
              when: groupToExpr(when),
              actions: [action(), ...(rule?.actions.slice(1) ?? [])],
              ...(message.trim() ? { message: withTextIn(rule?.message, locale, message.trim()) } : {}),
            });
          }}
        >
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="rule-name">{t("label")}</FieldLabel>
              <Input
                id="rule-name"
                required
                disabled={rule !== null}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
              <FieldDescription>
                {t("id")}: <code className="font-mono">{id || "…"}</code>
              </FieldDescription>
            </Field>
            <ConditionBuilder
              legend={t("when")}
              emptyLabel={t("always")}
              attributes={attributes}
              value={when}
              onChange={setWhen}
            />
            <div className="grid grid-cols-3 gap-2">
              <Field>
                <FieldLabel htmlFor="rule-do">{t("then")}</FieldLabel>
                <NativeSelect id="rule-do" value={doWhat} onChange={(e) => setDo(e.target.value as Action["do"])}>
                  {(["require", "exclude", "setDefault", "hide"] as const).map((d) => (
                    <NativeSelectOption key={d} value={d}>
                      {t(`actions.${d}`)}
                    </NativeSelectOption>
                  ))}
                </NativeSelect>
              </Field>
              <Field>
                <FieldLabel htmlFor="rule-attr">{t("attribute")}</FieldLabel>
                <NativeSelect
                  id="rule-attr"
                  value={attr}
                  onChange={(e) => {
                    setAttr(e.target.value);
                    setValue("");
                  }}
                >
                  {attributes.map((a) => (
                    <NativeSelectOption key={a.id} value={a.id}>
                      {a.label ?? a.id}
                    </NativeSelectOption>
                  ))}
                </NativeSelect>
              </Field>
              {doWhat === "hide" ? null : (
                <Field>
                  <FieldLabel htmlFor="rule-value">{t("value")}</FieldLabel>
                  {target?.options || target?.type === "boolean" ? (
                    <NativeSelect id="rule-value" required value={value} onChange={(e) => setValue(e.target.value)}>
                      <NativeSelectOption value="">…</NativeSelectOption>
                      {(
                        target.options ?? [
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
                    <Input id="rule-value" required value={value} onChange={(e) => setValue(e.target.value)} />
                  )}
                </Field>
              )}
            </div>
            <div className="grid grid-cols-[8rem_1fr] gap-2">
              <Field>
                <FieldLabel htmlFor="rule-priority">{t("priority")}</FieldLabel>
                <Input
                  id="rule-priority"
                  type="number"
                  value={priority}
                  onChange={(e) => setPriority(e.target.value)}
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="rule-message">{t("message")}</FieldLabel>
                <Input id="rule-message" value={message} onChange={(e) => setMessage(e.target.value)} />
              </Field>
            </div>
            <Button type="submit" disabled={pending || !id || !attr}>
              {pending ? t("saving") : t("save")}
            </Button>
          </FieldGroup>
        </form>
      )}
    </ResponsiveDialog>
  );
}

export function ConstraintDialog({
  constraint,
  attributes,
  onClose,
  onSave,
}: {
  constraint: Constraint | null;
  attributes: AttrInfo[];
  onClose: () => void;
  onSave: (c: Constraint) => Promise<void>;
}) {
  const t = useTranslations("Studio");
  const { pending } = useStudio();
  const parsed = constraint ? constraintFromExpr(constraint.expr) : { when: empty, must: empty };
  const [name, setName] = useState(constraint?.id ?? "");
  const [when, setWhen] = useState<ConditionGroup>(parsed?.when ?? empty);
  const [must, setMust] = useState<ConditionGroup>(parsed?.must ?? empty);
  const [severity, setSeverity] = useState<Constraint["severity"]>(constraint?.severity ?? "hard");
  const locale = useLocale();
  const [message, setMessage] = useState(textIn(constraint?.message, locale) ?? "");
  const id = constraint?.id ?? toKey(name);

  return (
    <ResponsiveDialog open onOpenChange={(open) => (open ? null : onClose())} title={t("constraintTitle")}>
      {parsed === null ? (
        <p className="pb-4 text-sm text-muted-foreground">{t("complex")}</p>
      ) : (
        <form
          className="pb-4"
          onSubmit={(e) => {
            e.preventDefault();
            void onSave({
              ...(constraint?.module ? { module: constraint.module } : {}),
              id,
              severity,
              expr: constraintToExpr(when, must),
              message: withTextIn(constraint?.message, locale, message.trim()),
            });
          }}
        >
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="constraint-name">{t("label")}</FieldLabel>
              <Input
                id="constraint-name"
                required
                disabled={constraint !== null}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
              <FieldDescription>
                {t("id")}: <code className="font-mono">{id || "…"}</code>
              </FieldDescription>
            </Field>
            <ConditionBuilder
              legend={t("when")}
              emptyLabel={t("always")}
              attributes={attributes}
              value={when}
              onChange={setWhen}
            />
            <ConditionBuilder
              legend={t("then")}
              emptyLabel={t("none")}
              attributes={attributes}
              value={must}
              onChange={setMust}
            />
            <Field>
              <FieldLabel htmlFor="constraint-severity">{t("severity")}</FieldLabel>
              <NativeSelect
                id="constraint-severity"
                value={severity}
                onChange={(e) => setSeverity(e.target.value as Constraint["severity"])}
              >
                <NativeSelectOption value="hard">{t("severities.hard")}</NativeSelectOption>
                <NativeSelectOption value="soft">{t("severities.soft")}</NativeSelectOption>
              </NativeSelect>
            </Field>
            <Field>
              <FieldLabel htmlFor="constraint-message">{t("message")}</FieldLabel>
              <Input id="constraint-message" required value={message} onChange={(e) => setMessage(e.target.value)} />
              <FieldDescription>{t("messageHelp")}</FieldDescription>
            </Field>
            <Button type="submit" disabled={pending || !id || must.conditions.length === 0}>
              {pending ? t("saving") : t("save")}
            </Button>
          </FieldGroup>
        </form>
      )}
    </ResponsiveDialog>
  );
}
