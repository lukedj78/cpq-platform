"use client";

import type { PriceListField, PriceListRow } from "@cpq-platform/services";
import { Alert, AlertDescription } from "@cpq-platform/ui/components/alert";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@cpq-platform/ui/components/alert-dialog";
import { Badge } from "@cpq-platform/ui/components/badge";
import { Button } from "@cpq-platform/ui/components/button";
import { Card, CardContent, CardHeader, CardTitle } from "@cpq-platform/ui/components/card";
import { DescriptionItem, DescriptionList } from "@cpq-platform/ui/components/description-list";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@cpq-platform/ui/components/field";
import { Icon } from "@cpq-platform/ui/components/icon";
import { Input } from "@cpq-platform/ui/components/input";
import { NativeSelect, NativeSelectOption } from "@cpq-platform/ui/components/native-select";
import { PageHeader } from "@cpq-platform/ui/components/page-header";
import { useLocale, useTranslations } from "next-intl";
import { useId, useState, useTransition } from "react";
import { useRouter } from "@/i18n/navigation";
import { formatMinor } from "@/lib/model/money";
import { percent, statusVariant } from "@/lib/price-list";
import { savePriceListAction } from "../actions";
import { DeleteDraftButton } from "./delete-draft";
import { NewPriceListButton } from "./new-price-list";

const CURRENCIES = ["EUR", "CHF", "USD", "GBP"] as const;
const SYMBOL: Record<string, string> = { EUR: "€", CHF: "CHF", USD: "$", GBP: "£" };

/** "−35" or "-35,5" → −3500 / −3550 basis points; null when it is not a number. */
function toBasisPoints(text: string): number | null {
  const s = text.replace(/\s|%/g, "").replace("−", "-").replace(",", ".");
  if (!/^[+-]?\d+(\.\d{1,2})?$/.test(s)) return null;
  return Math.round(Number(s) * 100);
}

/** "0,94" → 94/100, kept as integers so the engine never sees a float. */
function toRate(text: string): { numerator: number; denominator: number } | null {
  const s = text.trim().replace(",", ".");
  const m = /^(\d+)(?:\.(\d{1,6}))?$/.exec(s);
  if (!m) return null;
  const decimals = m[2] ?? "";
  const numerator = Number(m[1] + decimals);
  return numerator > 0 ? { numerator, denominator: 10 ** decimals.length } : null;
}

const rateText = (r: PriceListRow["rate"], locale: string) =>
  r ? new Intl.NumberFormat(locale, { maximumFractionDigits: 6 }).format(r.numerator / r.denominator) : "";

export interface Trial {
  label: string;
  before: string;
  beforeCurrency: string;
  after: string;
  afterCurrency: string;
  ms: number;
}

/**
 * Board D31: the terms of a price list (validity, currency, rounding, the list it starts from and the change on it),
 * who it applies to and a trial on a saved configuration. «Salva» publishes a new version, after saying whose prices it
 * changes: quotes keep the one they were priced with.
 */
export function PriceListForm({
  row,
  bases,
  names,
  trial,
  canEdit,
}: {
  row: PriceListRow;
  bases: { id: string; name: string }[];
  names: string[];
  trial: Trial | null;
  canEdit: boolean;
}) {
  const t = useTranslations("PriceLists");
  const locale = useLocale();
  const router = useRouter();
  const id = useId();
  const [pending, start] = useTransition();
  const [name, setName] = useState(row.name);
  const [validFrom, setValidFrom] = useState(row.validFrom ?? "");
  const [validTo, setValidTo] = useState(row.validTo ?? "");
  const [currency, setCurrency] = useState(row.currency);
  const [rate, setRate] = useState(rateText(row.rate, locale));
  const [rounding, setRounding] = useState(row.rounding);
  const [base, setBase] = useState(row.baseListId ?? "");
  const [change, setChange] = useState(
    row.basisPoints ? new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(row.basisPoints / 100) : "0",
  );
  const [audience, setAudience] = useState(row.audience);
  const [error, setError] = useState<{ field?: PriceListField; failed?: boolean } | null>(null);
  const [asking, setAsking] = useState(false);
  const bp = toBasisPoints(change);

  /** What was typed is read before asking: the question is about a list that can be saved. */
  const ask = () => {
    setError(null);
    if (bp === null) return setError({ field: "basisPoints" });
    if (currency !== "EUR" && !toRate(rate)) return setError({ field: "rate" });
    setAsking(true);
  };
  const save = () =>
    start(async () => {
      if (bp === null) return;
      const r = currency === "EUR" ? null : toRate(rate);
      const res = await savePriceListAction(row.id, {
        name,
        baseListId: base || null,
        basisPoints: bp,
        currency,
        rate: r,
        rounding,
        vatBasisPoints: row.vatBasisPoints,
        audience,
        validFrom: validFrom || null,
        validTo: validTo || null,
      });
      setAsking(false);
      if (!res.ok) return setError(res.field ? { field: res.field } : { failed: true });
      router.refresh();
    });

  const fieldError = (f: PriceListField) => (error?.field === f ? <FieldError>{t(`errors.${f}`)}</FieldError> : null);
  const baseLabel = (b: { name: string }) => (bp ? `${b.name} · ${percent(bp, locale)}` : b.name);
  const saveButton = canEdit ? (
    <Button size="bar" disabled={pending} onClick={ask}>
      {t("save")}
    </Button>
  ) : null;

  return (
    <>
      <PageHeader
        className="max-md:hidden"
        eyebrow={t("eyebrow")}
        title={row.name}
        status={<Badge variant={statusVariant[row.status]}>{t(`status.${row.status}`)}</Badge>}
        actions={
          canEdit ? (
            <>
              {row.version === null ? <DeleteDraftButton id={row.id} name={row.name} /> : null}
              <NewPriceListButton names={names} from={{ id: row.id, name: row.name }} />
              <Button disabled={pending} onClick={ask}>
                {t("save")}
              </Button>
            </>
          ) : null
        }
      />
      {error?.failed ? (
        <Alert variant="destructive">
          <AlertDescription>{t("failed")}</AlertDescription>
        </Alert>
      ) : null}
      <div className="grid grid-cols-2 items-start gap-5 max-md:grid-cols-1 max-md:gap-3.5">
        <Card size="board" phone="bare">
          <CardHeader className="max-md:hidden">
            <CardTitle>{t("rules")}</CardTitle>
          </CardHeader>
          <CardContent>
            <FieldGroup gap={12}>
              <Field className="max-md:hidden" data-invalid={error?.field === "name" || undefined}>
                <FieldLabel htmlFor={`${id}-name`}>{t("name")}</FieldLabel>
                <Input id={`${id}-name`} value={name} disabled={!canEdit} onChange={(e) => setName(e.target.value)} />
                {fieldError("name")}
              </Field>
              <Field data-invalid={error?.field === "validity" || undefined}>
                <FieldLabel htmlFor={`${id}-from`}>{t("validFromLabel")}</FieldLabel>
                <Input
                  id={`${id}-from`}
                  type="date"
                  mono
                  value={validFrom}
                  disabled={!canEdit}
                  onChange={(e) => setValidFrom(e.target.value)}
                />
                {fieldError("validity")}
              </Field>
              <Field className="max-md:hidden">
                <FieldLabel htmlFor={`${id}-to`}>{t("validToLabel")}</FieldLabel>
                <Input
                  id={`${id}-to`}
                  type="date"
                  mono
                  value={validTo}
                  disabled={!canEdit}
                  onChange={(e) => setValidTo(e.target.value)}
                />
                <FieldDescription>{t("validToHint")}</FieldDescription>
              </Field>
              <Field className="max-md:hidden" data-invalid={error?.field === "currency" || undefined}>
                <FieldLabel htmlFor={`${id}-currency`}>{t("currency")}</FieldLabel>
                <NativeSelect
                  id={`${id}-currency`}
                  width="full"
                  value={currency}
                  disabled={!canEdit}
                  onChange={(e) => setCurrency(e.target.value)}
                >
                  {CURRENCIES.map((c) => (
                    <NativeSelectOption key={c} value={c}>
                      {`${c} · ${SYMBOL[c]}`}
                    </NativeSelectOption>
                  ))}
                </NativeSelect>
                {fieldError("currency")}
              </Field>
              {currency !== "EUR" ? (
                <Field className="max-md:hidden" data-invalid={error?.field === "rate" || undefined}>
                  <FieldLabel htmlFor={`${id}-rate`}>{t("rate", { currency })}</FieldLabel>
                  <Input
                    id={`${id}-rate`}
                    mono
                    inputMode="decimal"
                    value={rate}
                    disabled={!canEdit}
                    onChange={(e) => setRate(e.target.value)}
                  />
                  {fieldError("rate")}
                </Field>
              ) : null}
              <Field className="max-md:hidden">
                <FieldLabel htmlFor={`${id}-rounding`}>{t("rounding")}</FieldLabel>
                <NativeSelect
                  id={`${id}-rounding`}
                  width="full"
                  value={rounding}
                  disabled={!canEdit}
                  onChange={(e) => setRounding(e.target.value as PriceListRow["rounding"])}
                >
                  <NativeSelectOption value="halfUp">{t("roundingHalfUp")}</NativeSelectOption>
                  <NativeSelectOption value="halfEven">{t("roundingHalfEven")}</NativeSelectOption>
                </NativeSelect>
              </Field>
              <Field data-invalid={error?.field === "base" || undefined}>
                <FieldLabel htmlFor={`${id}-base`}>{t("base")}</FieldLabel>
                <NativeSelect
                  id={`${id}-base`}
                  width="full"
                  value={base}
                  disabled={!canEdit}
                  onChange={(e) => setBase(e.target.value)}
                >
                  <NativeSelectOption value="">{t("baseProducts")}</NativeSelectOption>
                  {bases.map((b) => (
                    <NativeSelectOption key={b.id} value={b.id}>
                      {baseLabel(b)}
                    </NativeSelectOption>
                  ))}
                </NativeSelect>
                {fieldError("base")}
              </Field>
              <Field className="max-md:hidden" data-invalid={error?.field === "basisPoints" || undefined}>
                <FieldLabel htmlFor={`${id}-change`}>{t("change")}</FieldLabel>
                <Input
                  id={`${id}-change`}
                  mono
                  inputMode="decimal"
                  value={change}
                  disabled={!canEdit}
                  onChange={(e) => setChange(e.target.value)}
                />
                <FieldDescription>{t("changeHint")}</FieldDescription>
                {fieldError("basisPoints")}
              </Field>
            </FieldGroup>
          </CardContent>
        </Card>
        <div className="flex flex-col gap-4">
          <Card size="board" className="max-md:hidden">
            <CardHeader>
              <CardTitle>{t("appliedTo")}</CardTitle>
            </CardHeader>
            <CardContent gap="board">
              <Field>
                <FieldLabel htmlFor={`${id}-audience`}>{t("audience")}</FieldLabel>
                <NativeSelect
                  id={`${id}-audience`}
                  width="full"
                  value={audience}
                  disabled={!canEdit}
                  onChange={(e) => setAudience(e.target.value as PriceListRow["audience"])}
                >
                  <NativeSelectOption value="everyone">{t("audienceEveryone")}</NativeSelectOption>
                  <NativeSelectOption value="assigned">{t("audienceAssigned")}</NativeSelectOption>
                </NativeSelect>
              </Field>
              <DescriptionList>
                <DescriptionItem term={t("customersTerm")} mono={false}>
                  {audience === "everyone" ? t("applied.everyone") : t("customersCount", { count: row.customers })}
                </DescriptionItem>
              </DescriptionList>
            </CardContent>
          </Card>
          <Card size="board" phone="bare">
            <CardHeader className="max-md:hidden">
              <CardTitle>{t("trial")}</CardTitle>
            </CardHeader>
            <CardContent gap="board">
              {trial ? (
                <>
                  <DescriptionList>
                    <DescriptionItem term={trial.label}>
                      <span className="max-md:hidden">
                        {formatMinor(trial.before, trial.beforeCurrency, locale)} →{" "}
                      </span>
                      {formatMinor(trial.after, trial.afterCurrency, locale)}
                    </DescriptionItem>
                  </DescriptionList>
                  <span className="max-md:hidden">
                    <Badge variant="success">
                      <Icon name="check" />
                      {t("engineMs", { ms: trial.ms })}
                    </Badge>
                  </span>
                </>
              ) : (
                <p className="text-caption text-muted-foreground">
                  {row.version === null ? t("trialDraft") : t("trialNothing")}
                </p>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
      {saveButton ? (
        <div className="sticky bottom-0 -mx-4 mt-auto -mb-4 flex gap-2 border-t border-border bg-background px-4 pt-3 pb-7 md:hidden">
          {row.version === null ? <DeleteDraftButton id={row.id} name={row.name} size="bar" /> : null}
          {saveButton}
        </div>
      ) : null}
      <AlertDialog open={asking} onOpenChange={setAsking}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("confirm.title", { name: name.trim() || row.name })}</AlertDialogTitle>
            <AlertDialogDescription>
              {audience === "everyone" ? t("confirm.everyone") : t("confirm.assigned", { count: row.customers })}{" "}
              {t("confirm.quotes")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("confirm.cancel")}</AlertDialogCancel>
            <AlertDialogAction
              disabled={pending}
              onClick={(e) => {
                e.preventDefault();
                save();
              }}
            >
              {t("confirm.apply")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
