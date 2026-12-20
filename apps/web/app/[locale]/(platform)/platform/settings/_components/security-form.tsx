"use client";

import {
  codeAttemptChoices,
  codeMinuteChoices,
  inviteDayChoices,
  type SecuritySettings,
  type SignUpMode,
  sessionDayChoices,
  signUpModes,
  supportMinuteChoices,
} from "@cpq-platform/auth/security";
import { Card, CardContent, CardHeader, CardTitle } from "@cpq-platform/ui/components/card";
import { Field, FieldContent, FieldDescription, FieldError, FieldLabel } from "@cpq-platform/ui/components/field";
import { Input } from "@cpq-platform/ui/components/input";
import { NativeSelect, NativeSelectOption } from "@cpq-platform/ui/components/native-select";
import { SegmentedControl, SegmentedControlItem } from "@cpq-platform/ui/components/segmented-control";
import { Switch } from "@cpq-platform/ui/components/switch";
import { useTranslations } from "next-intl";
import { useId, useState } from "react";
import { saveSecurityAction } from "../actions";
import { SettingsForm, useSettingsDraft } from "./settings-form";

type Props = {
  values: SecuritySettings;
  canSave: boolean;
  timeZone: string;
  updatedAt: string | null;
  updatedByName: string | null;
};

type Choice = "sessionDays" | "codeAttempts" | "codeMinutes" | "inviteDays" | "supportMinutes";
const choices: Record<Choice, readonly number[]> = {
  sessionDays: sessionDayChoices,
  codeAttempts: codeAttemptChoices,
  codeMinutes: codeMinuteChoices,
  inviteDays: inviteDayChoices,
  supportMinutes: supportMinuteChoices,
};

/** Board P22: who may get an account, how long codes, sessions and invitations last, support access's limit. */
export function SecurityForm({ values, canSave, timeZone, updatedAt, updatedByName }: Props) {
  const t = useTranslations("PlatformSettings.security");
  const form = useSettingsDraft(values, { at: updatedAt, by: updatedByName }, saveSecurityAction);
  const { draft, set, wrong } = form;
  const [domains, setDomains] = useState(values.domains.join(", "));
  const id = useId();
  const select = (k: Choice, hint?: boolean, phone = true) => (
    <Field className={phone ? undefined : "max-md:hidden"}>
      <FieldLabel htmlFor={`${id}-${k}`}>{t(k)}</FieldLabel>
      <NativeSelect
        id={`${id}-${k}`}
        width="full"
        disabled={!canSave}
        aria-invalid={wrong === k || undefined}
        value={String(draft[k])}
        onChange={(e) => set(k, Number(e.target.value) as never)}
      >
        {choices[k].map((n) => (
          <NativeSelectOption key={n} value={String(n)}>
            {t(`${k}Choice`, { n })}
          </NativeSelectOption>
        ))}
      </NativeSelect>
      {hint ? (
        <FieldDescription size="hint" className="max-md:hidden">
          {t(`${k}Hint`)}
        </FieldDescription>
      ) : null}
    </Field>
  );
  return (
    <SettingsForm form={form} canSave={canSave} timeZone={timeZone}>
      <Card size="board">
        <CardHeader>
          <CardTitle>{t("who")}</CardTitle>
        </CardHeader>
        <CardContent gap="board" className="flex flex-col items-start">
          <SegmentedControl<SignUpMode>
            aria-label={t("who")}
            value={draft.signUp}
            fill="phone"
            className="max-md:self-stretch"
            onValueChange={(v) => canSave && v && set("signUp", v)}
          >
            {signUpModes.map((m) => (
              <SegmentedControlItem key={m} value={m}>
                {t(`signUp.${m}`)}
              </SegmentedControlItem>
            ))}
          </SegmentedControl>
          <p className="m-0 text-caption text-muted-foreground max-md:hidden">{t(`signUpHint.${draft.signUp}`)}</p>
          {draft.signUp === "domains" ? (
            <Field className="self-stretch" data-invalid={wrong === "domains" || undefined}>
              <FieldLabel htmlFor={`${id}-domains`}>{t("domains")}</FieldLabel>
              <Input
                id={`${id}-domains`}
                mono
                readOnly={!canSave}
                aria-invalid={wrong === "domains" || undefined}
                placeholder="esempio.it, altro.it"
                value={domains}
                onChange={(e) => {
                  setDomains(e.target.value);
                  set("domains", e.target.value.split(/[\s,]+/).filter(Boolean));
                }}
              />
              {wrong === "domains" ? (
                <FieldError>{t("domainsInvalid")}</FieldError>
              ) : (
                <FieldDescription size="hint">{t("domainsHint")}</FieldDescription>
              )}
            </Field>
          ) : null}
        </CardContent>
      </Card>
      <Card size="board">
        <CardHeader>
          <CardTitle>{t("access")}</CardTitle>
        </CardHeader>
        <CardContent gap="board" className="flex flex-col">
          <div className="grid grid-cols-2 gap-4 max-md:grid-cols-1">
            {select("sessionDays", true)}
            {select("codeAttempts")}
            {select("codeMinutes", false, false)}
            {select("inviteDays", false, false)}
          </div>
          <Field orientation="horizontal" variant="item">
            <FieldContent>
              <FieldLabel htmlFor={`${id}-passkey`}>{t("operatorPasskey")}</FieldLabel>
              <FieldDescription size="hint" className="max-md:hidden">
                {t("operatorPasskeyHint")}
              </FieldDescription>
            </FieldContent>
            <Switch
              id={`${id}-passkey`}
              checked={draft.operatorPasskey}
              readOnly={!canSave}
              onCheckedChange={(c) => set("operatorPasskey", c)}
            />
          </Field>
        </CardContent>
      </Card>
      <Card size="board">
        <CardHeader>
          <CardTitle>{t("support")}</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 gap-4 max-md:grid-cols-1">{select("supportMinutes", true)}</div>
        </CardContent>
      </Card>
    </SettingsForm>
  );
}
