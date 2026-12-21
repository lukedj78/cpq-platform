"use client";

import type { MaintenanceSettings } from "@cpq-platform/services";
import { Alert, AlertDescription, AlertTitle } from "@cpq-platform/ui/components/alert";
import { Card, CardContent, CardHeader, CardTitle } from "@cpq-platform/ui/components/card";
import { Field, FieldContent, FieldDescription, FieldError, FieldLabel } from "@cpq-platform/ui/components/field";
import { Icon } from "@cpq-platform/ui/components/icon";
import { Input } from "@cpq-platform/ui/components/input";
import { NativeSelect, NativeSelectOption } from "@cpq-platform/ui/components/native-select";
import { Switch } from "@cpq-platform/ui/components/switch";
import { useTranslations } from "next-intl";
import { useId } from "react";
import { saveMaintenanceAction } from "../actions";
import { SettingsForm, useSettingsDraft } from "./settings-form";
import { fromLocalInput, toLocalInput } from "./zoned";

type Props = {
  values: MaintenanceSettings;
  minuteChoices: number[];
  /** Whether tenants see the maintenance page right now (by hand or in the window). */
  active: boolean;
  canSave: boolean;
  timeZone: string;
  updatedAt: string | null;
  updatedByName: string | null;
};

type When = "expectedEnd" | "noticeFrom" | "noticeTo" | "windowStart";

/** Board P26: switch maintenance on, warn every tenant with a banner, schedule a window. */
export function MaintenanceForm({ values, minuteChoices, active, canSave, timeZone, ...last }: Props) {
  const t = useTranslations("PlatformSettings.maintenance");
  const form = useSettingsDraft(values, { at: last.updatedAt, by: last.updatedByName }, saveMaintenanceAction);
  const { draft, set, wrong } = form;
  const id = useId();
  const when = (k: When) => (
    <Field data-invalid={wrong === k || undefined}>
      <FieldLabel htmlFor={`${id}-${k}`}>{t(k)}</FieldLabel>
      <Input
        id={`${id}-${k}`}
        type="datetime-local"
        readOnly={!canSave}
        aria-invalid={wrong === k || undefined}
        value={toLocalInput(draft[k], timeZone)}
        onChange={(e) => set(k, fromLocalInput(e.target.value, timeZone))}
      />
      {wrong === k ? <FieldError>{t(`invalid.${k}`)}</FieldError> : null}
    </Field>
  );
  return (
    <SettingsForm form={form} canSave={canSave} timeZone={timeZone}>
      {active ? (
        <Alert variant="warning" appearance="soft-tone">
          <Icon name="wrench" />
          <AlertTitle>{t("activeTitle")}</AlertTitle>
          <AlertDescription>{t("activeText")}</AlertDescription>
        </Alert>
      ) : null}
      <Card size="board">
        <CardHeader>
          <CardTitle>{t("mode")}</CardTitle>
        </CardHeader>
        <CardContent gap="board" className="flex flex-col">
          <Field orientation="horizontal" variant="item">
            <FieldContent>
              <FieldLabel htmlFor={`${id}-on`}>{t("maintenance")}</FieldLabel>
              <FieldDescription size="hint">{t("maintenanceHint")}</FieldDescription>
            </FieldContent>
            <Switch
              id={`${id}-on`}
              checked={draft.maintenance}
              readOnly={!canSave}
              onCheckedChange={(c) => set("maintenance", c)}
            />
          </Field>
          <div className="grid grid-cols-2 gap-4 max-md:grid-cols-1">{when("expectedEnd")}</div>
        </CardContent>
      </Card>
      <Card size="board">
        <CardHeader>
          <CardTitle>{t("notice")}</CardTitle>
        </CardHeader>
        <CardContent gap="board" className="flex flex-col">
          <Field data-invalid={wrong === "notice" || undefined}>
            <FieldLabel htmlFor={`${id}-notice`}>{t("message")}</FieldLabel>
            <Input
              id={`${id}-notice`}
              readOnly={!canSave}
              maxLength={200}
              value={draft.notice}
              onChange={(e) => set("notice", e.target.value)}
            />
          </Field>
          <div className="grid grid-cols-2 gap-4 max-md:grid-cols-1">
            {when("noticeFrom")}
            {when("noticeTo")}
          </div>
          <p className="m-0 text-caption text-muted-foreground">{t("noticeHint")}</p>
        </CardContent>
      </Card>
      <Card size="board">
        <CardHeader>
          <CardTitle>{t("window")}</CardTitle>
        </CardHeader>
        <CardContent gap="board" className="flex flex-col">
          <div className="grid grid-cols-2 gap-4 max-md:grid-cols-1">
            {when("windowStart")}
            <Field>
              <FieldLabel htmlFor={`${id}-minutes`}>{t("windowMinutes")}</FieldLabel>
              <NativeSelect
                id={`${id}-minutes`}
                width="full"
                disabled={!canSave}
                value={String(draft.windowMinutes)}
                onChange={(e) => set("windowMinutes", Number(e.target.value) as MaintenanceSettings["windowMinutes"])}
              >
                {minuteChoices.map((m) => (
                  <NativeSelectOption key={m} value={String(m)}>
                    {t("minutesChoice", { n: m })}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            </Field>
          </div>
          <p className="m-0 text-caption text-muted-foreground">{t("windowHint")}</p>
        </CardContent>
      </Card>
    </SettingsForm>
  );
}
