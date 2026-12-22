"use client";

import type { Expr, PriceList } from "@cpq-platform/engine";
import { Badge } from "@cpq-platform/ui/components/badge";
import { Button } from "@cpq-platform/ui/components/button";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@cpq-platform/ui/components/field";
import { Input } from "@cpq-platform/ui/components/input";
import { NativeSelect, NativeSelectOption } from "@cpq-platform/ui/components/native-select";
import { ResponsiveDialog } from "@cpq-platform/ui/components/responsive-dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@cpq-platform/ui/components/table";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { type ConditionGroup, groupFromExpr, groupToExpr, readsOf } from "@/lib/model/conditions";
import { toKey } from "@/lib/model/keys";
import { formatMinor, minorToInput, toMinor } from "@/lib/model/money";
import { type AttrInfo, ConditionBuilder } from "./condition-builder";
import { useStudio } from "./studio-context";

type PriceRule = PriceList["rules"][number];
const empty: ConditionGroup = { join: "all", conditions: [] };

/** Wireframe D8: the product's price list and its items. */
export function PricingTab() {
  const t = useTranslations("Studio");
  const locale = useLocale();
  const { draft, canEdit, apply, pending } = useStudio();
  const model = draft.document.model;
  const list = draft.document.priceLists[0];
  const [editing, setEditing] = useState<PriceRule | "new" | null>(null);

  if (!list)
    return (
      <div className="flex flex-col gap-4 py-4">
        <p className="text-sm text-muted-foreground">{t("none")}</p>
        {canEdit ? (
          <div>
            <Button
              disabled={pending}
              onClick={() =>
                void apply({
                  type: "priceList.add",
                  priceList: {
                    schemaVersion: 1,
                    id: "listino",
                    version: 1,
                    productId: model.id,
                    currency: "EUR",
                    rounding: "halfUp",
                    vatBasisPoints: 2200,
                    rules: [],
                  },
                })
              }
            >
              {t("newPriceList")}
            </Button>
          </div>
        ) : null}
      </div>
    );

  return (
    <div className="flex flex-col gap-4 py-4">
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant="outline">{list.currency}</Badge>
        <Badge variant="outline">{t("vatValue", { value: list.vatBasisPoints / 100 })}</Badge>
        {canEdit ? (
          <Button className="ml-auto" onClick={() => setEditing("new")}>
            {t("add")}
          </Button>
        ) : null}
      </div>
      {list.rules.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("none")}</p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("priceRule")}</TableHead>
              <TableHead>{t("type")}</TableHead>
              <TableHead>{t("amount")}</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {list.rules.map((r) => (
              <TableRow key={r.id}>
                <TableCell>
                  <span className="font-medium">{r.label}</span>
                </TableCell>
                <TableCell>
                  <Badge variant="outline">{t(`priceRuleTypes.${r.type}`)}</Badge>
                </TableCell>
                <TableCell>
                  <span className="font-mono text-sm">
                    {r.type === "percent"
                      ? `${r.basisPoints / 100} %`
                      : `${formatMinor(r.amount, list.currency, locale)}${
                          r.type === "perUnit" && r.quantity.k === "ref"
                            ? ` ${t("per")} ${r.divisor} ${r.quantity.id}`
                            : ""
                        }`}
                  </span>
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
                        onClick={() => void apply({ type: "priceRule.remove", priceList: list.id, id: r.id })}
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
        <PriceRuleDialog
          rule={editing === "new" ? null : editing}
          reads={readsOf(model)}
          quantities={[
            ...(model.attributes as AttrInfo[]).filter((a) => ["integer", "decimal", "quantity"].includes(a.type)),
            ...model.formulas.map((f) => ({ id: f.id, label: f.label ?? f.id, type: "formula" })),
          ]}
          onClose={() => setEditing(null)}
          onSave={async (rule) => {
            const type = editing === "new" ? "priceRule.add" : "priceRule.update";
            if (await apply({ type, priceList: list.id, rule })) setEditing(null);
          }}
        />
      ) : null}
    </div>
  );
}

function PriceRuleDialog({
  rule,
  reads,
  quantities,
  onClose,
  onSave,
}: {
  rule: PriceRule | null;
  /** What its condition can read. */
  reads: AttrInfo[];
  quantities: AttrInfo[];
  onClose: () => void;
  onSave: (r: PriceRule) => Promise<void>;
}) {
  const t = useTranslations("Studio");
  const { pending } = useStudio();
  const parsedWhen = rule?.when ? groupFromExpr(rule.when) : empty;
  const [label, setLabel] = useState(rule?.label ?? "");
  const [type, setType] = useState<PriceRule["type"]>(rule?.type ?? "fixed");
  const [amount, setAmount] = useState(rule && rule.type !== "percent" ? minorToInput(rule.amount) : "");
  const [percent, setPercent] = useState(rule?.type === "percent" ? String(rule.basisPoints / 100) : "");
  const [quantity, setQuantity] = useState(
    rule?.type === "perUnit" && rule.quantity.k === "ref" ? rule.quantity.id : (quantities[0]?.id ?? ""),
  );
  const [divisor, setDivisor] = useState(rule?.type === "perUnit" ? String(rule.divisor) : "1");
  const [when, setWhen] = useState<ConditionGroup>(parsedWhen ?? empty);
  const [invalid, setInvalid] = useState(false);
  const id = rule?.id ?? toKey(label);

  function build(): PriceRule | null {
    const whenExpr: Expr | undefined = when.conditions.length ? groupToExpr(when) : undefined;
    const base = { id, label: label.trim(), ...(whenExpr ? { when: whenExpr } : {}) };
    if (type === "percent") {
      const bp = Math.round(Number(percent.replace(",", ".")) * 100);
      return Number.isFinite(bp) ? { ...base, type, basisPoints: bp } : null;
    }
    const minor = toMinor(amount);
    if (minor === null) return null;
    if (type === "fixed") return { ...base, type, amount: minor };
    if (!quantity || !/^\d+$/.test(divisor) || divisor === "0") return null;
    return { ...base, type, amount: minor, quantity: { k: "ref", id: quantity }, divisor };
  }

  return (
    <ResponsiveDialog open onOpenChange={(open) => (open ? null : onClose())} title={t("priceRule")}>
      {parsedWhen === null ? (
        <p className="pb-4 text-sm text-muted-foreground">{t("complex")}</p>
      ) : (
        <form
          className="pb-4"
          onSubmit={(e) => {
            e.preventDefault();
            const r = build();
            setInvalid(r === null);
            if (r) void onSave(r);
          }}
        >
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="price-label">{t("label")}</FieldLabel>
              <Input id="price-label" required value={label} onChange={(e) => setLabel(e.target.value)} />
            </Field>
            <Field>
              <FieldLabel htmlFor="price-type">{t("type")}</FieldLabel>
              <NativeSelect
                id="price-type"
                value={type}
                disabled={rule !== null}
                onChange={(e) => setType(e.target.value as PriceRule["type"])}
              >
                {(["fixed", "perUnit", "percent"] as const).map((x) => (
                  <NativeSelectOption key={x} value={x}>
                    {t(`priceRuleTypes.${x}`)}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            </Field>
            {type === "percent" ? (
              <Field data-invalid={invalid || undefined}>
                <FieldLabel htmlFor="price-percent">{t("percent")}</FieldLabel>
                <Input
                  id="price-percent"
                  required
                  inputMode="decimal"
                  value={percent}
                  onChange={(e) => setPercent(e.target.value)}
                />
              </Field>
            ) : (
              <Field data-invalid={invalid || undefined}>
                <FieldLabel htmlFor="price-amount">{t("amount")}</FieldLabel>
                <Input
                  id="price-amount"
                  required
                  inputMode="decimal"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  aria-invalid={invalid || undefined}
                />
                {invalid ? <FieldError>{t("amount")}</FieldError> : null}
              </Field>
            )}
            {type === "perUnit" ? (
              <div className="grid grid-cols-2 gap-2">
                <Field>
                  <FieldLabel htmlFor="price-qty">{t("quantityOf")}</FieldLabel>
                  <NativeSelect id="price-qty" value={quantity} onChange={(e) => setQuantity(e.target.value)}>
                    {quantities.map((q) => (
                      <NativeSelectOption key={q.id} value={q.id}>
                        {q.label ?? q.id}
                      </NativeSelectOption>
                    ))}
                  </NativeSelect>
                </Field>
                <Field>
                  <FieldLabel htmlFor="price-divisor">{t("divisor")}</FieldLabel>
                  <Input
                    id="price-divisor"
                    required
                    inputMode="numeric"
                    value={divisor}
                    onChange={(e) => setDivisor(e.target.value)}
                  />
                  <FieldDescription>{t("divisorHelp")}</FieldDescription>
                </Field>
              </div>
            ) : null}
            <ConditionBuilder
              legend={t("appliesWhen")}
              emptyLabel={t("always")}
              attributes={reads}
              value={when}
              onChange={setWhen}
            />
            <Button type="submit" disabled={pending || !id}>
              {pending ? t("saving") : t("save")}
            </Button>
          </FieldGroup>
        </form>
      )}
    </ResponsiveDialog>
  );
}
