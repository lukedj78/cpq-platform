"use client";

import type { ExtraChoice } from "@cpq-platform/services";

import { Button } from "@cpq-platform/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@cpq-platform/ui/components/dropdown-menu";
import { Field, FieldDescription, FieldError, FieldLabel } from "@cpq-platform/ui/components/field";
import { Icon } from "@cpq-platform/ui/components/icon";
import { Input } from "@cpq-platform/ui/components/input";
import { NativeSelect, NativeSelectOption } from "@cpq-platform/ui/components/native-select";
import { ResponsiveDialog } from "@cpq-platform/ui/components/responsive-dialog";
import { SegmentedControl, SegmentedControlItem } from "@cpq-platform/ui/components/segmented-control";
import { useLocale, useTranslations } from "next-intl";
import { useId, useState, useTransition } from "react";
import { useRouter } from "@/i18n/navigation";
import { submitting } from "@/lib/form";
import {
  addExtraAction,
  addPositionAction,
  addTableExtraAction,
  type PositionResult,
  removeExtraAction,
  removePositionAction,
  setPositionQuantityAction,
} from "../../../actions";

const FORM = "position-form";

/** The error a refused position reads as (G13). */
function useFailure() {
  const t = useTranslations("QuoteEditor");
  return (r: Exclude<PositionResult, { ok: true }>) =>
    r.code === "not_found"
      ? t("errors.notFound")
      : r.code === "conflict"
        ? t("errors.sent")
        : r.status === "currency"
          ? t("errors.currency")
          : r.status === "amount"
            ? t("errors.amount")
            : r.status === "label"
              ? t("errors.label")
              : r.status
                ? t("errors.invalid")
                : t("errors.other");
}

const quantityOf = (text: string) => (/^\d{1,4}$/.test(text.trim()) ? Number(text.trim()) : 0);

export type PositionChoice = { id: string; label: string };

/**
 * G13's «Aggiungi posizione» (a saved configuration from the list) and «Da codice» (its code, as G14 reads it): the
 * engine prices it on the quote's date and it becomes the next position.
 */
export function AddPositionButton({
  quoteId,
  choices,
  byCode = false,
  size,
  short = false,
}: {
  quoteId: string;
  choices: PositionChoice[];
  byCode?: boolean;
  size?: "bar";
  /** The phone's bar: «+ Posizione». */
  short?: boolean;
}) {
  const t = useTranslations("QuoteEditor");
  const router = useRouter();
  const id = useId();
  const fail = useFailure();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const submit = (form: FormData) => {
    const quantity = quantityOf(String(form.get("quantity") ?? ""));
    if (quantity < 1) return setError(t("errors.quantity"));
    setError(null);
    start(async () => {
      const r = await addPositionAction(quoteId, {
        ...(byCode ? { code: String(form.get("code") ?? "") } : { configurationId: String(form.get("configuration")) }),
        quantity,
      });
      if (!r.ok) return setError(fail(r));
      setOpen(false);
      router.refresh();
    });
  };
  return (
    <>
      <Button variant="outline" size={size} onClick={() => setOpen(true)}>
        <Icon name={short ? "plus" : byCode ? "qr-code" : "sliders-horizontal"} />
        {short ? t("positionShort") : byCode ? t("fromCode") : t("addPosition")}
      </Button>
      {open ? (
        <ResponsiveDialog
          open={open}
          onOpenChange={setOpen}
          media={<Icon name={byCode ? "qr-code" : "sliders-horizontal"} />}
          title={byCode ? t("fromCodeTitle") : t("addPositionTitle")}
          size="form"
          footer={
            <>
              <Button variant="outline" className="max-md:hidden" onClick={() => setOpen(false)}>
                {t("cancel")}
              </Button>
              <Button type="submit" form={FORM} disabled={pending || (!byCode && choices.length === 0)}>
                {t("add")}
              </Button>
            </>
          }
        >
          <form id={FORM} onSubmit={submitting(submit)} className="flex flex-col gap-3.5">
            {byCode ? (
              <Field>
                <FieldLabel htmlFor={`${id}-code`}>{t("code")}</FieldLabel>
                <Input id={`${id}-code`} name="code" mono required placeholder="CFG-2412-7KQ" autoComplete="off" />
              </Field>
            ) : (
              <Field>
                <FieldLabel htmlFor={`${id}-configuration`}>{t("configuration")}</FieldLabel>
                <NativeSelect id={`${id}-configuration`} name="configuration" width="full" required>
                  {choices.map((c) => (
                    <NativeSelectOption key={c.id} value={c.id}>
                      {c.label}
                    </NativeSelectOption>
                  ))}
                </NativeSelect>
                {choices.length === 0 ? <FieldError>{t("noConfigurations")}</FieldError> : null}
              </Field>
            )}
            <Field>
              <FieldLabel htmlFor={`${id}-quantity`}>{t("quantity")}</FieldLabel>
              <Input id={`${id}-quantity`} name="quantity" mono inputMode="numeric" defaultValue="1" required />
            </Field>
            {error ? <FieldError>{error}</FieldError> : null}
          </form>
        </ResponsiveDialog>
      ) : null}
    </>
  );
}

/** A position's «…» (G13): its quantity, and «Rimuovi» for every position but the first. */
export function PositionActions({
  positionId,
  number,
  quantity,
  canRemove,
}: {
  positionId: string;
  number: number;
  quantity: number;
  canRemove: boolean;
}) {
  const t = useTranslations("QuoteEditor");
  const router = useRouter();
  const id = useId();
  const fail = useFailure();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const run = (fn: () => Promise<PositionResult>, after?: () => void) =>
    start(async () => {
      const r = await fn();
      if (!r.ok) return setError(fail(r));
      after?.();
      router.refresh();
    });
  const submit = (form: FormData) => {
    const n = quantityOf(String(form.get("quantity") ?? ""));
    if (n < 1) return setError(t("errors.quantity"));
    setError(null);
    run(
      () => setPositionQuantityAction(positionId, n),
      () => setOpen(false),
    );
  };
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={<Button variant="ghost" size="icon" aria-label={t("positionActions", { number })} />}
        >
          <Icon name="more-horizontal" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onClick={() => setOpen(true)}>
            <Icon name="pencil" />
            {t("changeQuantity")}
          </DropdownMenuItem>
          {canRemove ? (
            <DropdownMenuItem
              variant="destructive"
              disabled={pending}
              onClick={() => run(() => removePositionAction(positionId))}
            >
              <Icon name="trash" />
              {t("remove")}
            </DropdownMenuItem>
          ) : null}
        </DropdownMenuContent>
      </DropdownMenu>
      {open ? (
        <ResponsiveDialog
          open={open}
          onOpenChange={setOpen}
          media={<Icon name="pencil" />}
          title={t("quantityTitle", { number })}
          size="form"
          footer={
            <>
              <Button variant="outline" className="max-md:hidden" onClick={() => setOpen(false)}>
                {t("cancel")}
              </Button>
              <Button type="submit" form={`${FORM}-${positionId}`} disabled={pending}>
                {t("save")}
              </Button>
            </>
          }
        >
          <form id={`${FORM}-${positionId}`} onSubmit={submitting(submit)} className="flex flex-col gap-3.5">
            <Field>
              <FieldLabel htmlFor={`${id}-q`}>{t("quantity")}</FieldLabel>
              <Input id={`${id}-q`} name="quantity" mono inputMode="numeric" defaultValue={String(quantity)} required />
            </Field>
            {error ? <FieldError>{error}</FieldError> : null}
          </form>
        </ResponsiveDialog>
      ) : null}
    </>
  );
}

/**
 * G13's «Voce extra»: a row of a data table with a money column (F5.2.5, «Trasporto · zona B» from `zone_consegna`), or
 * a free line (fitting) with its amount; each with its quantity, VAT as the quote's. A row's amount is frozen when added.
 */
export function AddExtraButton({ quoteId, tables }: { quoteId: string; tables: ExtraChoice[] }) {
  const t = useTranslations("QuoteEditor");
  const locale = useLocale();
  const router = useRouter();
  const id = useId();
  const fail = useFailure();
  const [open, setOpen] = useState(false);
  // The board opens on «Da tabella dati»; with no table to read from, on the free line.
  const [kind, setKind] = useState<"table" | "free">(tables.length ? "table" : "free");
  const [tableId, setTableId] = useState(tables[0]?.id ?? "");
  const [row, setRow] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const table = tables.find((x) => x.id === tableId);
  const euro = (n: number) =>
    new Intl.NumberFormat(locale, { style: "currency", currency: "EUR", minimumFractionDigits: 2 }).format(n);
  const done = (r: PositionResult) => {
    if (!r.ok) return setError(fail(r));
    setOpen(false);
    router.refresh();
  };
  const submit = (form: FormData) => {
    const quantity = quantityOf(String(form.get("quantity") ?? ""));
    if (quantity < 1) return setError(t("errors.quantity"));
    setError(null);
    start(async () => {
      if (kind === "table") {
        const picked = table?.rows[row];
        if (!table || !picked) return setError(t("errors.invalid"));
        return done(await addTableExtraAction(quoteId, { tableId: table.id, key: picked.key, quantity, locale }));
      }
      done(
        await addExtraAction(quoteId, {
          label: String(form.get("label") ?? ""),
          detail: String(form.get("detail") ?? ""),
          amount: String(form.get("amount") ?? ""),
          quantity,
        }),
      );
    });
  };
  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)}>
        <Icon name="plus" />
        {t("extra")}
      </Button>
      {open ? (
        <ResponsiveDialog
          open={open}
          onOpenChange={setOpen}
          media={<Icon name="plus" />}
          title={t("extraTitle")}
          size="form"
          footer={
            <>
              <Button variant="outline" className="max-md:hidden" onClick={() => setOpen(false)}>
                {t("cancel")}
              </Button>
              <Button type="submit" form={`${FORM}-extra`} disabled={pending || (kind === "table" && !table)}>
                {t("add")}
              </Button>
            </>
          }
        >
          <form id={`${FORM}-extra`} onSubmit={submitting(submit)} className="flex flex-col gap-3.5">
            <SegmentedControl
              aria-label={t("extraKind")}
              value={kind}
              onValueChange={(v) => setKind(v as "table" | "free")}
              className="self-stretch"
            >
              <SegmentedControlItem value="table">{t("fromTable")}</SegmentedControlItem>
              <SegmentedControlItem value="free">{t("freeLine")}</SegmentedControlItem>
            </SegmentedControl>
            {kind === "table" ? (
              tables.length === 0 ? (
                <FieldDescription>{t("noTables")}</FieldDescription>
              ) : (
                <>
                  <Field>
                    <FieldLabel htmlFor={`${id}-table`}>{t("table")}</FieldLabel>
                    <NativeSelect
                      id={`${id}-table`}
                      className="w-full"
                      value={tableId}
                      onChange={(e) => {
                        setTableId(e.target.value);
                        setRow(0);
                      }}
                    >
                      {tables.map((x) => (
                        <NativeSelectOption key={x.id} value={x.id}>
                          {x.name}
                        </NativeSelectOption>
                      ))}
                    </NativeSelect>
                  </Field>
                  <Field>
                    <FieldLabel htmlFor={`${id}-row`}>{t("row")}</FieldLabel>
                    <NativeSelect
                      id={`${id}-row`}
                      className="w-full"
                      value={String(row)}
                      onChange={(e) => setRow(Number(e.target.value))}
                    >
                      {(table?.rows ?? []).map((r, i) => (
                        <NativeSelectOption key={JSON.stringify(r.key)} value={String(i)}>
                          {`${r.words} · ${euro(r.amount)}`}
                        </NativeSelectOption>
                      ))}
                    </NativeSelect>
                  </Field>
                </>
              )
            ) : (
              <>
                <Field>
                  <FieldLabel htmlFor={`${id}-label`}>{t("extraLabel")}</FieldLabel>
                  <Input id={`${id}-label`} name="label" required maxLength={200} placeholder={t("extraLabelHint")} />
                </Field>
                <Field>
                  <FieldLabel htmlFor={`${id}-amount`}>{t("extraAmount")}</FieldLabel>
                  <Input id={`${id}-amount`} name="amount" mono inputMode="decimal" required placeholder="180,00" />
                </Field>
              </>
            )}
            <Field>
              <FieldLabel htmlFor={`${id}-quantity`}>{t("quantity")}</FieldLabel>
              <Input id={`${id}-quantity`} name="quantity" mono inputMode="numeric" defaultValue="1" required />
            </Field>
            {kind === "table" && tables.length ? <FieldDescription>{t("tableHint")}</FieldDescription> : null}
            {error ? <FieldError>{error}</FieldError> : null}
          </form>
        </ResponsiveDialog>
      ) : null}
    </>
  );
}

/** An extra item's «…» (G13): «Rimuovi». */
export function ExtraActions({ extraId, label }: { extraId: string; label: string }) {
  const t = useTranslations("QuoteEditor");
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant="ghost" size="icon" aria-label={t("extraActions", { label })} />}>
        <Icon name="more-horizontal" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem
          variant="destructive"
          disabled={pending}
          onClick={() =>
            start(async () => {
              const r = await removeExtraAction(extraId);
              if (r.ok) router.refresh();
            })
          }
        >
          <Icon name="trash" />
          {t("remove")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
