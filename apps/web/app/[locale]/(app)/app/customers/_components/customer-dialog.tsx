"use client";

import type { CustomerField, CustomerInput, CustomerRow } from "@cpq-platform/services";
import { Button } from "@cpq-platform/ui/components/button";
import { Field, FieldDescription, FieldError, FieldLabel } from "@cpq-platform/ui/components/field";
import { Icon } from "@cpq-platform/ui/components/icon";
import { Input } from "@cpq-platform/ui/components/input";
import { ResponsiveDialog } from "@cpq-platform/ui/components/responsive-dialog";
import { SegmentedControl, SegmentedControlItem } from "@cpq-platform/ui/components/segmented-control";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@cpq-platform/ui/components/select";
import { useTranslations } from "next-intl";
import { type ReactNode, useId, useState, useTransition } from "react";
import { useRouter } from "@/i18n/navigation";
import { submitting } from "@/lib/form";
import { createCustomerAction, updateCustomerAction } from "../actions";

type Kind = CustomerInput["kind"];
const FORM = "customer-form";
/** Until price lists exist (D30, D31) every customer is on the base one. */
const BASE_LIST = "base";

export type PriceListOption = { id: string; name: string };

/**
 * Board G17: a company or a person, the fields that make a quote (name, VAT number or tax code, email, phone, price
 * list, postcode). Editing (G7's Modifica) adds address, city and, for a company, what it does. A wrong field says
 * so under itself (G17 Er).
 */
export function CustomerDialog({
  open,
  onOpenChange,
  customer,
  lists = [],
}: {
  open: boolean;
  /** The published price lists a customer can be given (D30); none means the base one. */
  lists?: PriceListOption[];
  onOpenChange: (open: boolean) => void;
  /** The customer to edit; none for a new one. */
  customer?: CustomerRow;
}) {
  const t = useTranslations("Customers");
  const router = useRouter();
  const id = useId();
  const [kind, setKind] = useState<Kind>(customer?.kind ?? "company");
  const [wrong, setWrong] = useState<CustomerField | "other" | null>(null);
  const [pending, start] = useTransition();
  const [list, setList] = useState<string>(customer?.priceListId ?? BASE_LIST);
  const editing = customer !== undefined;
  const company = kind === "company";

  function submit(form: FormData) {
    const get = (k: string) => String(form.get(k) ?? "");
    const input: CustomerInput = {
      kind,
      name: get("name"),
      vatNumber: get("vatNumber"),
      taxCode: get("taxCode"),
      email: get("email"),
      phone: get("phone"),
      postalCode: get("postalCode"),
      address: editing ? get("address") : null,
      city: editing ? get("city") : null,
      sector: editing && company ? get("sector") : null,
      priceListId: list === BASE_LIST ? null : list,
    };
    setWrong(null);
    start(async () => {
      const r = customer ? await updateCustomerAction(customer.id, input) : await createCustomerAction(input);
      if (!r.ok) return setWrong(r.field ?? "other");
      onOpenChange(false);
      if (customer) router.refresh();
      else router.push(`/app/customers/${r.id}`);
    });
  }

  const listItems = [{ value: BASE_LIST, label: t("baseList") }, ...lists.map((l) => ({ value: l.id, label: l.name }))];

  const field = (
    name: CustomerField | "phone" | "address" | "city" | "sector",
    label: string,
    extra?: {
      type?: string;
      required?: boolean;
      hint?: ReactNode;
      value?: string | null;
      /** Left out of the phone's drawer (G17 phone): name, VAT number and price list are enough to quote. */
      wideOnly?: boolean;
    },
  ) => (
    <Field data-invalid={wrong === name || undefined} className={extra?.wideOnly ? "max-md:hidden" : undefined}>
      <FieldLabel htmlFor={`${id}-${name}`}>{label}</FieldLabel>
      <Input
        id={`${id}-${name}`}
        name={name}
        type={extra?.type}
        required={extra?.required}
        defaultValue={extra?.value ?? ""}
        autoComplete="off"
        aria-invalid={wrong === name || undefined}
      />
      {wrong === name ? (
        <FieldError>{t(`error.${name}`)}</FieldError>
      ) : extra?.hint ? (
        <FieldDescription size="hint">{extra.hint}</FieldDescription>
      ) : null}
    </Field>
  );

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={onOpenChange}
      media={<Icon name={editing ? "pencil" : "user-plus"} />}
      title={editing ? t("editTitle") : t("new")}
      size="form-pair"
      footer={
        <>
          <Button variant="outline" className="max-md:hidden" onClick={() => onOpenChange(false)}>
            {t("cancel")}
          </Button>
          <Button type="submit" form={FORM} disabled={pending}>
            {editing ? t("save") : t("create")}
          </Button>
        </>
      }
    >
      <form id={FORM} onSubmit={submitting(submit)} className="flex flex-col gap-3.5">
        <SegmentedControl<Kind>
          aria-label={t("kindLabel")}
          value={kind}
          className="self-stretch"
          onValueChange={(v) => v && setKind(v)}
        >
          <SegmentedControlItem value="company" className="grow-0">
            {t("kind.company")}
          </SegmentedControlItem>
          <SegmentedControlItem value="person" className="grow-0">
            {t("kind.person")}
          </SegmentedControlItem>
        </SegmentedControl>
        <div className="grid gap-3.5 md:grid-cols-2">
          {field("name", company ? t("companyName") : t("personName"), { required: true, value: customer?.name })}
          {company
            ? field("vatNumber", t("vatNumber"), { value: customer?.vatNumber })
            : field("taxCode", t("taxCode"), { value: customer?.taxCode })}
          {field("email", t("email"), { type: "email", value: customer?.email, wideOnly: !editing })}
          {field("phone", t("phone"), { type: "tel", value: customer?.phone, wideOnly: !editing })}
          <Field data-invalid={wrong === "priceListId" || undefined}>
            <FieldLabel htmlFor={`${id}-list`}>{t("priceList")}</FieldLabel>
            <Select items={listItems} value={list} onValueChange={(v) => v && setList(String(v))}>
              <SelectTrigger id={`${id}-list`} className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {listItems.map((l) => (
                  <SelectItem key={l.value} value={l.value}>
                    {l.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {wrong === "priceListId" ? <FieldError>{t("error.priceListId")}</FieldError> : null}
          </Field>
          {field("postalCode", t("postalCode"), {
            hint: t("postalCodeHint"),
            value: customer?.postalCode,
            wideOnly: !editing,
          })}
          {editing ? (
            <>
              {field("address", t("address"), { value: customer?.address })}
              {field("city", t("city"), { value: customer?.city })}
              {company ? field("sector", t("sector"), { hint: t("sectorHint"), value: customer?.sector }) : null}
            </>
          ) : null}
        </div>
        {wrong === "other" ? <FieldError>{t("error.other")}</FieldError> : null}
      </form>
    </ResponsiveDialog>
  );
}

/** The button that opens G17 (G6's header, its empty state and the phone's bar). */
export function NewCustomerButton({ size, lists }: { size?: "bar"; lists?: PriceListOption[] }) {
  const t = useTranslations("Customers");
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button size={size} onClick={() => setOpen(true)}>
        <Icon name="plus" />
        {t("new")}
      </Button>
      {open ? <CustomerDialog open={open} onOpenChange={setOpen} lists={lists} /> : null}
    </>
  );
}

/** G7's Modifica: the same dialog, with the customer's values. */
export function EditCustomerButton({ customer, lists }: { customer: CustomerRow; lists?: PriceListOption[] }) {
  const t = useTranslations("Customers");
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)}>
        <Icon name="pencil" />
        {t("edit")}
      </Button>
      {open ? <CustomerDialog open={open} onOpenChange={setOpen} customer={customer} lists={lists} /> : null}
    </>
  );
}
