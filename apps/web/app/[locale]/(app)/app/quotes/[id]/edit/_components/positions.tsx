"use client";

import { Button } from "@cpq-platform/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@cpq-platform/ui/components/dropdown-menu";
import { Field, FieldError, FieldLabel } from "@cpq-platform/ui/components/field";
import { Icon } from "@cpq-platform/ui/components/icon";
import { Input } from "@cpq-platform/ui/components/input";
import { NativeSelect, NativeSelectOption } from "@cpq-platform/ui/components/native-select";
import { ResponsiveDialog } from "@cpq-platform/ui/components/responsive-dialog";
import { useTranslations } from "next-intl";
import { useId, useState, useTransition } from "react";
import { useRouter } from "@/i18n/navigation";
import {
  addPositionAction,
  type PositionResult,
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
          <form id={FORM} action={submit} className="flex flex-col gap-3.5">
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
          <form id={`${FORM}-${positionId}`} action={submit} className="flex flex-col gap-3.5">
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
