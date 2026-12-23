"use client";

import { type Expr, type LocalizedText, textIn, withTextIn } from "@cpq-platform/engine";
import { Badge } from "@cpq-platform/ui/components/badge";
import { Button, buttonClass } from "@cpq-platform/ui/components/button";
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@cpq-platform/ui/components/field";
import { Icon } from "@cpq-platform/ui/components/icon";
import { Input } from "@cpq-platform/ui/components/input";
import { NativeSelect, NativeSelectOption } from "@cpq-platform/ui/components/native-select";
import { ResponsiveDialog } from "@cpq-platform/ui/components/responsive-dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@cpq-platform/ui/components/table";
import { useLocale, useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { Link } from "@/i18n/navigation";
import {
  type ConditionGroup,
  constraintFromExpr,
  constraintToExpr,
  groupFromExpr,
  groupToExpr,
  readsOf,
  undecided,
} from "@/lib/model/conditions";
import { calledOf } from "@/lib/model/names";
import type { RuleAction } from "@/lib/model/rule-actions";
import { useModelWords } from "../editor/_components/use-model-words";
import { ActionFields } from "../rules/[rule]/_components/part-fields";
import { type AttrInfo, ConditionBuilder } from "./condition-builder";
import { Consequences } from "./consequences";
import { NewLogicDialog } from "./new-logic-dialog";
import { useStudio } from "./studio-context";

type Action = RuleAction;
export interface Rule {
  id: string;
  label?: string;
  module?: string;
  priority: number;
  when: Expr;
  actions: Action[];
  message?: LocalizedText;
}
export interface Constraint {
  id: string;
  label?: string;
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
  const words = useModelWords(model);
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
              <TableHead>{t("label")}</TableHead>
              <TableHead>{kind === "rules" ? t("action") : t("severity")}</TableHead>
              <TableHead>{t("message")}</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((r) => (
              <TableRow key={r.id}>
                <TableCell>
                  <div className="flex flex-col">
                    <span className="font-medium">{calledOf(r)}</span>
                    <code className="font-mono text-xs text-muted-foreground">{r.id}</code>
                  </div>
                </TableCell>
                <TableCell>
                  {"actions" in r ? (
                    r.actions.map((a) => (
                      <Badge key={`${a.do}-${a.attr}`} variant="outline">
                        {t(`actions.${a.do}`)} {words.name(a.attr)}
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
      {editing === "new" ? (
        <NewLogicDialog
          start={kind === "rules" ? "propose" : "oblige"}
          onClose={() => setEditing(null)}
          onSave={async (made, element) => {
            if (await apply({ type: `${made}.add`, [made]: element })) setEditing(null);
          }}
        />
      ) : editing && "actions" in editing ? (
        <RuleDialog
          rule={editing}
          attributes={attributes}
          onClose={() => setEditing(null)}
          onSave={async (rule) => {
            if (await apply({ type: "rule.update", rule })) setEditing(null);
          }}
        />
      ) : editing ? (
        <ConstraintDialog
          constraint={editing}
          onClose={() => setEditing(null)}
          onSave={async (constraint) => {
            if (await apply({ type: "constraint.update", constraint })) setEditing(null);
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
  rule: Rule;
  attributes: AttrInfo[];
  onClose: () => void;
  onSave: (r: Rule) => Promise<void>;
}) {
  const t = useTranslations("Studio");
  const { productId, draft, pending } = useStudio();
  const reads = useMemo(() => readsOf(draft.document.model), [draft.document.model]);
  const words = useModelWords(draft.document.model);
  const parsed = groupFromExpr(rule.when);
  const [when, setWhen] = useState<ConditionGroup>(parsed ?? empty);
  const [actions, setActions] = useState<Action[]>(rule.actions);
  const [priority, setPriority] = useState(String(rule.priority ?? 0));
  const locale = useLocale();
  const [message, setMessage] = useState(textIn(rule.message, locale) ?? "");
  const edited = {
    ...(rule.module ? { module: rule.module } : {}),
    ...(rule.label ? { label: rule.label } : {}),
    id: rule.id,
    priority: Number(priority),
    when: groupToExpr(when),
    actions,
    ...(message.trim() ? { message: withTextIn(rule.message, locale, message.trim()) } : {}),
  };
  return (
    <ResponsiveDialog
      open
      onOpenChange={(open) => (open ? null : onClose())}
      title={`${t("ruleTitle")} · ${calledOf(rule)}`}
    >
      {parsed === null ? (
        <div className="flex flex-col items-start gap-3 pb-4">
          <p className="m-0 text-sm text-muted-foreground">{t("complexRule")}</p>
          <Link href={`/app/products/${productId}/rules/${rule.id}`} className={buttonClass({ variant: "outline" })}>
            <Icon name="workflow" />
            {t("openRule")}
          </Link>
        </div>
      ) : (
        <form
          className="pb-4"
          onSubmit={(e) => {
            e.preventDefault();
            void onSave(edited);
          }}
        >
          <FieldGroup>
            <ConditionBuilder
              legend={t("when")}
              emptyLabel={t("always")}
              attributes={reads}
              value={when}
              onChange={setWhen}
            />
            {/* Every action it has, each with all its values. */}
            {actions.map((action, i) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: an action has no id, and here none is added or removed
              <FieldSet key={i}>
                <FieldLegend variant="label">{t("then")}</FieldLegend>
                <ActionFields
                  action={action}
                  attributes={attributes}
                  words={words}
                  onChange={(next) => setActions(actions.map((x, j) => (j === i ? next : x)))}
                />
              </FieldSet>
            ))}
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
            <Consequences kind="rule" element={parsed && !undecided(edited.when) ? edited : null} isNew={false} />
            <Button type="submit" disabled={pending || undecided(edited.when)}>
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
  onClose,
  onSave,
}: {
  constraint: Constraint;
  onClose: () => void;
  onSave: (c: Constraint) => Promise<void>;
}) {
  const t = useTranslations("Studio");
  const { productId, draft, pending } = useStudio();
  const reads = useMemo(() => readsOf(draft.document.model), [draft.document.model]);
  const parsed = constraintFromExpr(constraint.expr);
  const [when, setWhen] = useState<ConditionGroup>(parsed?.when ?? empty);
  const [must, setMust] = useState<ConditionGroup>(parsed?.must ?? empty);
  const [severity, setSeverity] = useState<Constraint["severity"]>(constraint.severity ?? "hard");
  const locale = useLocale();
  const [message, setMessage] = useState(textIn(constraint.message, locale) ?? "");

  const edited = {
    ...(constraint.module ? { module: constraint.module } : {}),
    ...(constraint.label ? { label: constraint.label } : {}),
    id: constraint.id,
    severity,
    expr: constraintToExpr(when, must),
    message: withTextIn(constraint.message, locale, message.trim()),
  };
  return (
    <ResponsiveDialog
      open
      onOpenChange={(open) => (open ? null : onClose())}
      title={`${t("constraintTitle")} · ${calledOf(constraint)}`}
    >
      {parsed === null ? (
        <div className="flex flex-col items-start gap-3 pb-4">
          <p className="m-0 text-sm text-muted-foreground">{t("complexConstraint")}</p>
          <Link
            href={`/app/products/${productId}/constraints/${constraint.id}`}
            className={buttonClass({ variant: "outline" })}
          >
            <Icon name="workflow" />
            {t("openRule")}
          </Link>
        </div>
      ) : (
        <form
          className="pb-4"
          onSubmit={(e) => {
            e.preventDefault();
            void onSave(edited);
          }}
        >
          <FieldGroup>
            <ConditionBuilder
              legend={t("when")}
              emptyLabel={t("always")}
              attributes={reads}
              value={when}
              onChange={setWhen}
            />
            <ConditionBuilder
              legend={t("mustHold")}
              emptyLabel={t("none")}
              attributes={reads}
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
            <Consequences kind="constraint" element={parsed && !undecided(edited.expr) ? edited : null} isNew={false} />
            <Button type="submit" disabled={pending || must.conditions.length === 0 || undecided(edited.expr)}>
              {pending ? t("saving") : t("save")}
            </Button>
          </FieldGroup>
        </form>
      )}
    </ResponsiveDialog>
  );
}
