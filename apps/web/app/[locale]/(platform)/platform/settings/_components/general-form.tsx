"use client";

import type { GeneralSettings } from "@cpq-platform/services";
import { Button } from "@cpq-platform/ui/components/button";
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
import { NativeSelect, NativeSelectOption } from "@cpq-platform/ui/components/native-select";
import { useTranslations } from "next-intl";
import { useId } from "react";
import { saveGeneralAction } from "../actions";
import { SettingsForm, useSettingsDraft } from "./settings-form";

type Props = {
  values: GeneralSettings;
  appUrl: string;
  locales: string[];
  timeZones: string[];
  canSave: boolean;
  updatedAt: string | null;
  updatedByName: string | null;
};

/** Board P21's fields, with its "Salvato" state and the last change under them. */
export function GeneralForm({ values, appUrl, locales, timeZones, canSave, updatedAt, updatedByName }: Props) {
  const t = useTranslations("PlatformSettings");
  const form = useSettingsDraft(values, { at: updatedAt, by: updatedByName }, saveGeneralAction);
  const { draft, set, wrong } = form;
  const id = useId();
  const field = (k: keyof GeneralSettings) => ({
    id: `${id}-${k}`,
    "aria-invalid": wrong === k || undefined,
    readOnly: !canSave,
  });
  const error = (k: keyof GeneralSettings) =>
    wrong === k ? <FieldError>{t(`general.invalid.${k}`)}</FieldError> : null;
  return (
    <SettingsForm form={form} canSave={canSave} timeZone={values.timeZone}>
      <div className="grid grid-cols-2 gap-4 max-md:grid-cols-1">
        <Field data-invalid={wrong === "productName" || undefined}>
          <FieldLabel htmlFor={field("productName").id}>{t("general.productName")}</FieldLabel>
          <Input
            {...field("productName")}
            value={draft.productName}
            maxLength={60}
            onChange={(e) => set("productName", e.target.value)}
          />
          {error("productName") ?? <FieldDescription size="hint">{t("general.productNameHint")}</FieldDescription>}
        </Field>
        <Field className="max-md:hidden">
          <FieldLabel htmlFor={`${id}-appUrl`}>{t("general.appUrl")}</FieldLabel>
          <Input id={`${id}-appUrl`} mono readOnly value={appUrl} />
          <FieldDescription size="hint">{t("general.appUrlHint")}</FieldDescription>
        </Field>
        <Field>
          <FieldLabel htmlFor={field("defaultLocale").id}>{t("general.defaultLocale")}</FieldLabel>
          <NativeSelect
            {...field("defaultLocale")}
            width="full"
            disabled={!canSave}
            value={draft.defaultLocale}
            onChange={(e) => set("defaultLocale", e.target.value as GeneralSettings["defaultLocale"])}
          >
            {locales.map((l) => (
              <NativeSelectOption key={l} value={l}>
                {t(`general.locales.${l}`)}
              </NativeSelectOption>
            ))}
          </NativeSelect>
          <FieldDescription size="hint" className="max-md:hidden">
            {t("general.defaultLocaleHint")}
          </FieldDescription>
        </Field>
        <Field>
          <FieldLabel htmlFor={field("timeZone").id}>{t("general.timeZone")}</FieldLabel>
          <NativeSelect
            {...field("timeZone")}
            width="full"
            disabled={!canSave}
            value={draft.timeZone}
            onChange={(e) => set("timeZone", e.target.value as GeneralSettings["timeZone"])}
          >
            {timeZones.map((z) => (
              <NativeSelectOption key={z} value={z}>
                {z}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </Field>
        <Field data-invalid={wrong === "supportEmail" || undefined}>
          <FieldLabel htmlFor={field("supportEmail").id}>{t("general.supportEmail")}</FieldLabel>
          <Input
            {...field("supportEmail")}
            type="email"
            value={draft.supportEmail}
            onChange={(e) => set("supportEmail", e.target.value)}
          />
          {error("supportEmail") ?? (
            <FieldDescription size="hint" className="max-md:hidden">
              {t("general.supportEmailHint")}
            </FieldDescription>
          )}
        </Field>
        <Field data-invalid={wrong === "statusPageUrl" || undefined} className="max-md:hidden">
          <FieldLabel htmlFor={field("statusPageUrl").id}>{t("general.statusPageUrl")}</FieldLabel>
          <Input
            {...field("statusPageUrl")}
            mono
            type="url"
            value={draft.statusPageUrl}
            onChange={(e) => set("statusPageUrl", e.target.value)}
          />
          {error("statusPageUrl")}
        </Field>
      </div>
      <Item variant="bare" className="max-md:hidden">
        <ItemMedia variant="icon">
          <Icon name="image" />
        </ItemMedia>
        <ItemContent>
          <ItemTitle>{t("general.logo")}</ItemTitle>
          <ItemDescription>{t("general.logoHint")}</ItemDescription>
        </ItemContent>
        <ItemActions>
          <Button variant="outline" aria-disabled title={t("soon")}>
            <Icon name="upload" />
            {t("general.upload")}
          </Button>
        </ItemActions>
      </Item>
      {error("defaultLocale") ?? error("timeZone")}
    </SettingsForm>
  );
}
