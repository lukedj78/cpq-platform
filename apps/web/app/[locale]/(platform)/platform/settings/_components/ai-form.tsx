"use client";

import type { AiSettings, EveVersion } from "@cpq-platform/services";
import { Alert, AlertDescription, AlertTitle } from "@cpq-platform/ui/components/alert";
import { Badge } from "@cpq-platform/ui/components/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@cpq-platform/ui/components/card";
import { Field, FieldContent, FieldDescription, FieldLabel } from "@cpq-platform/ui/components/field";
import { Icon } from "@cpq-platform/ui/components/icon";
import { NativeSelect, NativeSelectOption } from "@cpq-platform/ui/components/native-select";
import { Switch } from "@cpq-platform/ui/components/switch";
import { useFormatter, useTranslations } from "next-intl";
import { useId } from "react";
import { saveAiAction } from "../actions";
import { SettingsForm, useSettingsDraft } from "./settings-form";

/** Where the platform's own model comes from, set by the deployment. */
export type PlatformModel = {
  provider: "gateway" | "anthropic" | "fake" | "none";
  /** The environment variable that signs in to it, or names it. */
  variable: string;
  set: boolean;
};

type Props = {
  values: AiSettings;
  versions: EveVersion[];
  budgets: AiSettings["monthlyBudget"][];
  atBudget: AiSettings["atBudget"][];
  platform: PlatformModel;
  canSave: boolean;
  timeZone: string;
  updatedAt: string | null;
  updatedByName: string | null;
};

/** Board P24's fields: the model, the data rules and the budget; on a phone only the version and the budget. */
export function AiForm({ values, versions, budgets, atBudget, platform, canSave, timeZone, ...last }: Props) {
  const t = useTranslations("PlatformSettings.ai");
  const format = useFormatter();
  const form = useSettingsDraft(values, { at: last.updatedAt, by: last.updatedByName }, saveAiAction);
  const { draft, set } = form;
  const id = useId();

  const versionField = (layout: "desk" | "phone") => (
    <Field>
      <FieldLabel htmlFor={`${id}-${layout}-version`}>{t("version")}</FieldLabel>
      <NativeSelect
        id={`${id}-${layout}-version`}
        width="full"
        disabled={!canSave}
        value={draft.version}
        onChange={(e) => set("version", e.target.value as AiSettings["version"])}
      >
        {versions.map((v) => (
          <NativeSelectOption key={v.key} value={v.key}>
            {layout === "phone"
              ? t("versionShort", { version: v.key })
              : v.evaluatedAt
                ? t("versionEvaluated", {
                    version: v.key,
                    when: format.dateTime(new Date(v.evaluatedAt), { day: "numeric", month: "short", timeZone: "UTC" }),
                  })
                : t("versionModel", { version: v.key, model: v.modelName })}
          </NativeSelectOption>
        ))}
      </NativeSelect>
      {layout === "desk" ? <FieldDescription size="hint">{t("versionHint")}</FieldDescription> : null}
    </Field>
  );

  const budgetField = (layout: "desk" | "phone") => (
    <Field>
      <FieldLabel htmlFor={`${id}-${layout}-budget`}>{t(layout === "desk" ? "budget" : "budgetShort")}</FieldLabel>
      <NativeSelect
        id={`${id}-${layout}-budget`}
        width="full"
        disabled={!canSave}
        value={String(draft.monthlyBudget)}
        onChange={(e) => set("monthlyBudget", Number(e.target.value) as AiSettings["monthlyBudget"])}
      >
        {budgets.map((n) => (
          <NativeSelectOption key={n} value={String(n)}>
            {n ? t("budgetChoice", { n }) : t("noBudget")}
          </NativeSelectOption>
        ))}
      </NativeSelect>
    </Field>
  );

  return (
    <SettingsForm form={form} canSave={canSave} timeZone={timeZone} phoneBar>
      <div className="flex flex-col gap-4.5 max-md:gap-3.5">
        <Alert variant="ai" appearance="soft-tone">
          <Icon name="sparkles" />
          <AlertTitle>{t("principle")}</AlertTitle>
          <AlertDescription className="max-md:hidden">{t("principleDetail")}</AlertDescription>
          <AlertDescription className="md:hidden">{t("principleShort")}</AlertDescription>
        </Alert>
        <div className="flex flex-col gap-4.5 max-md:hidden">
          <Card size="board">
            <CardHeader>
              <CardTitle>{t("model")}</CardTitle>
            </CardHeader>
            <CardContent gap="board" className="flex flex-col">
              <div className="grid grid-cols-2 gap-4">
                <Field>
                  <FieldLabel htmlFor={`${id}-provider`}>{t("provider")}</FieldLabel>
                  <NativeSelect id={`${id}-provider`} width="full" disabled value={platform.provider}>
                    <NativeSelectOption value={platform.provider}>
                      {t(`providers.${platform.provider}`)}
                    </NativeSelectOption>
                  </NativeSelect>
                  <FieldDescription size="hint">{t("providerHint")}</FieldDescription>
                </Field>
                {versionField("desk")}
              </div>
              <ul className="m-0 flex list-none flex-col p-0">
                <li className="flex items-center gap-3 border-b border-(--surface-sunken) py-2.5">
                  <span className="flex-1 text-label">{t("key")}</span>
                  <code className="text-caption text-muted-foreground">{platform.variable}</code>
                  {platform.set ? (
                    <Badge variant="success">{t("keySet")}</Badge>
                  ) : (
                    <Badge variant={platform.provider === "none" ? "neutral" : "warning"}>{t("keyMissing")}</Badge>
                  )}
                </li>
              </ul>
            </CardContent>
          </Card>
          <Card size="board">
            <CardHeader>
              <CardTitle>{t("data")}</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col">
              <Field orientation="horizontal" variant="switch">
                <FieldContent>
                  <FieldLabel htmlFor={`${id}-desk-training`} variant="name">
                    {t("noTraining")}
                  </FieldLabel>
                  <FieldDescription size="hint">{t("noTrainingHint")}</FieldDescription>
                </FieldContent>
                <Switch id={`${id}-desk-training`} checked readOnly />
              </Field>
              <Field orientation="horizontal" variant="switch">
                <FieldContent>
                  <FieldLabel htmlFor={`${id}-own`} variant="name">
                    {t("ownKeys")}
                  </FieldLabel>
                  <FieldDescription size="hint">{t("ownKeysHint")}</FieldDescription>
                </FieldContent>
                <Switch
                  id={`${id}-own`}
                  checked={draft.ownKeys}
                  readOnly={!canSave}
                  onCheckedChange={(v) => set("ownKeys", v)}
                />
              </Field>
            </CardContent>
          </Card>
          <Card size="board">
            <CardHeader>
              <CardTitle>{t("budgetTitle")}</CardTitle>
            </CardHeader>
            <CardContent gap="board" className="flex flex-col">
              <div className="grid grid-cols-2 gap-4">
                {budgetField("desk")}
                <Field>
                  <FieldLabel htmlFor={`${id}-at`}>{t("atBudget")}</FieldLabel>
                  <NativeSelect
                    id={`${id}-at`}
                    width="full"
                    disabled={!canSave || draft.monthlyBudget === 0}
                    value={draft.atBudget}
                    onChange={(e) => set("atBudget", e.target.value as AiSettings["atBudget"])}
                  >
                    {atBudget.map((c) => (
                      <NativeSelectOption key={c} value={c}>
                        {t(`atBudgetChoices.${c}`)}
                      </NativeSelectOption>
                    ))}
                  </NativeSelect>
                </Field>
              </div>
            </CardContent>
          </Card>
        </div>
        <div className="flex flex-col gap-3.5 md:hidden">
          {versionField("phone")}
          <Field orientation="horizontal" variant="switch">
            <FieldLabel htmlFor={`${id}-phone-training`} variant="name" className="flex-1">
              {t("noTrainingShort")}
            </FieldLabel>
            <Switch id={`${id}-phone-training`} checked readOnly />
          </Field>
          {budgetField("phone")}
        </div>
      </div>
    </SettingsForm>
  );
}
