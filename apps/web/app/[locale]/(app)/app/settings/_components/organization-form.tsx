"use client";

import type { OrganizationCurrency, OrganizationLocale, OrganizationSettings } from "@cpq-platform/services";
import { Badge } from "@cpq-platform/ui/components/badge";
import { Button } from "@cpq-platform/ui/components/button";
import { DescriptionItem, DescriptionList } from "@cpq-platform/ui/components/description-list";
import { Field, FieldDescription, FieldError, FieldLabel } from "@cpq-platform/ui/components/field";
import { Icon } from "@cpq-platform/ui/components/icon";
import { Input } from "@cpq-platform/ui/components/input";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from "@cpq-platform/ui/components/item";
import { Logo } from "@cpq-platform/ui/components/logo";
import { NativeSelect, NativeSelectOption } from "@cpq-platform/ui/components/native-select";
import { PageHeader } from "@cpq-platform/ui/components/page-header";
import { useFormatter, useTranslations } from "next-intl";
import { type ReactNode, useId, useRef, useState, useTransition } from "react";
import { saveOrganizationAction } from "../actions";
import { type UploadLogoResult, uploadLogoAction } from "../brand/actions";

type Draft = Omit<OrganizationSettings, "vatNumber" | "locale"> & { vatNumber: string; locale: OrganizationLocale };
type Problem = "name" | "vatNumber" | "slugInvalid" | "slugTaken" | "general";
type Layout = "desk" | "phone";

const toDraft = (o: OrganizationSettings): Draft => ({
  ...o,
  vatNumber: o.vatNumber ?? "",
  locale: o.locale ?? "it",
});

/** Wireframe C9: the company's data, the defaults of new documents, the logo and where the data live. */
export function OrganizationForm({
  initial,
  logo: savedLogo,
  currencies,
  vatRates,
}: {
  initial: OrganizationSettings;
  logo: string | null;
  currencies: OrganizationCurrency[];
  /** In basis points. */
  vatRates: number[];
}) {
  const t = useTranslations("OrganizationSettings");
  const brand = useTranslations("Brand");
  const format = useFormatter();
  const id = useId();
  const [saved, setSaved] = useState(() => toDraft(initial));
  const [draft, setDraft] = useState(saved);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [done, setDone] = useState(false);
  const [logo, setLogo] = useState(savedLogo);
  const [logoProblem, setLogoProblem] = useState<Extract<UploadLogoResult, { ok: false }>["code"] | null>(null);
  const [pending, start] = useTransition();
  const [uploading, upload] = useTransition();
  const fileInput = useRef<HTMLInputElement>(null);
  const dirty = JSON.stringify(draft) !== JSON.stringify(saved);

  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => {
    setDraft((d) => ({ ...d, [k]: v }));
    setDone(false);
    setProblem(null);
  };

  const save = () =>
    start(async () => {
      const r = await saveOrganizationAction(draft);
      if (r.ok) {
        const next = toDraft(r.organization);
        setSaved(next);
        setDraft(next);
        setDone(true);
        return;
      }
      if (r.field === "slug") setProblem(r.code === "conflict" ? "slugTaken" : "slugInvalid");
      else setProblem(r.field === "name" || r.field === "vatNumber" ? r.field : "general");
    });

  const send = (file: File) =>
    upload(async () => {
      const form = new FormData();
      form.set("which", "logoLight");
      form.set("file", file);
      const r = await uploadLogoAction(form);
      setLogoProblem(r.ok ? null : r.code);
      if (r.ok) setLogo(r.brand.logoLight);
    });

  const textField = (key: "name" | "vatNumber" | "slug", layout: Layout) => {
    const wrong = key === "slug" ? problem === "slugInvalid" || problem === "slugTaken" : problem === key;
    return (
      <Field data-invalid={wrong || undefined}>
        <FieldLabel htmlFor={`${id}-${layout}-${key}`}>{t(key)}</FieldLabel>
        <Input
          id={`${id}-${layout}-${key}`}
          value={draft[key]}
          maxLength={key === "name" ? 120 : 48}
          autoComplete="off"
          spellCheck={false}
          aria-invalid={wrong || undefined}
          onChange={(e) => set(key, e.target.value)}
        />
        {wrong && problem ? <FieldError match>{t(`problem.${problem}`)}</FieldError> : null}
        {key === "slug" && !wrong && draft.slug !== saved.slug ? (
          <FieldDescription size="hint">{t("slugHint")}</FieldDescription>
        ) : null}
      </Field>
    );
  };

  const choice = (key: "locale" | "currency" | "vat", layout: Layout, value: string, options: ReactNode) => (
    <Field>
      <FieldLabel htmlFor={`${id}-${layout}-${key}`}>{t(key)}</FieldLabel>
      <NativeSelect
        id={`${id}-${layout}-${key}`}
        width="full"
        value={value}
        onChange={(e) => {
          const v = e.target.value;
          if (key === "vat") set("vatBasisPoints", Number(v));
          else if (key === "currency") set("currency", v as OrganizationCurrency);
          else set("locale", v as OrganizationLocale);
        }}
      >
        {options}
      </NativeSelect>
      {key !== "locale" &&
      (key === "vat" ? draft.vatBasisPoints !== saved.vatBasisPoints : draft.currency !== saved.currency) ? (
        <FieldDescription size="hint">{t("defaultsHint")}</FieldDescription>
      ) : null}
    </Field>
  );
  const currencyField = (layout: Layout) =>
    choice(
      "currency",
      layout,
      draft.currency,
      currencies.map((c) => (
        <NativeSelectOption key={c} value={c}>
          {t(`currencies.${c}`)}
        </NativeSelectOption>
      )),
    );
  const vatField = (layout: Layout) =>
    choice(
      "vat",
      layout,
      String(draft.vatBasisPoints),
      vatRates.map((r) => (
        <NativeSelectOption key={r} value={String(r)}>
          {`${format.number(r / 100, { maximumFractionDigits: 2 })} %`}
        </NativeSelectOption>
      )),
    );

  const notes = (
    <>
      {done && !dirty ? (
        <FieldDescription role="status" size="hint">
          {t("saved")}
        </FieldDescription>
      ) : null}
      {problem === "general" ? (
        <FieldDescription tone="destructive" role="alert">
          {t("problem.general")}
        </FieldDescription>
      ) : null}
    </>
  );

  return (
    <>
      <input
        ref={fileInput}
        type="file"
        hidden
        accept="image/png,image/svg+xml,image/webp"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) send(file);
        }}
      />
      <div className="flex flex-1 flex-col gap-5 max-md:hidden">
        <PageHeader as="h2" size="section" title={t("title")} description={t("description")} />
        <div className="grid max-w-205 grid-cols-2 gap-4">
          {textField("name", "desk")}
          {textField("vatNumber", "desk")}
          {textField("slug", "desk")}
          {choice(
            "locale",
            "desk",
            draft.locale,
            (["it", "en"] as const).map((l) => (
              <NativeSelectOption key={l} value={l}>
                {t(`locales.${l}`)}
              </NativeSelectOption>
            )),
          )}
          {currencyField("desk")}
          {vatField("desk")}
        </div>
        <div className="flex">
          <Item variant="bare" size="default" flush>
            <ItemMedia variant="tile">
              {logo ? <Logo src={logo} alt={t("logoAlt", { name: saved.name })} /> : t("logo")}
            </ItemMedia>
            <ItemContent>
              <ItemTitle>{t("logo")}</ItemTitle>
              <ItemDescription size="label">{t("logoHint")}</ItemDescription>
            </ItemContent>
            <ItemActions>
              <Button
                variant="outline"
                disabled={uploading}
                aria-busy={uploading || undefined}
                onClick={() => fileInput.current?.click()}
              >
                <Icon name="upload" />
                {t(logo ? "replace" : "upload")}
              </Button>
            </ItemActions>
          </Item>
        </div>
        {logoProblem ? (
          <FieldDescription tone="destructive" role="alert">
            {brand(`logoProblem.${logoProblem}`)}
          </FieldDescription>
        ) : null}
        <Item variant="card">
          <ItemMedia>
            <Icon name="globe" />
          </ItemMedia>
          <ItemContent gap={0}>
            <ItemTitle>{t("eu")}</ItemTitle>
            <ItemDescription size="label">{t("euHint")}</ItemDescription>
          </ItemContent>
          <ItemActions>
            <Badge variant="neutral">{t("euBadge")}</Badge>
          </ItemActions>
        </Item>
        <div className="flex items-center justify-end gap-4">
          {notes}
          <Button disabled={pending} onClick={save}>
            {t("save")}
          </Button>
        </div>
      </div>
      <div className="flex flex-1 flex-col gap-3.5 md:hidden">
        {textField("name", "phone")}
        {textField("vatNumber", "phone")}
        {currencyField("phone")}
        {vatField("phone")}
        <DescriptionList>
          <DescriptionItem term={t("data")} mono={false}>
            {t("euBadge")}
          </DescriptionItem>
        </DescriptionList>
        {notes}
        <div className="sticky bottom-0 -mx-4 mt-auto -mb-4 flex gap-2 border-t border-border bg-background px-4 pt-3 pb-7">
          <Button size="bar" disabled={pending} onClick={save}>
            {t("save")}
          </Button>
        </div>
      </div>
    </>
  );
}
