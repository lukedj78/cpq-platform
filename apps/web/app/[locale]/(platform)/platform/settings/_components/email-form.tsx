"use client";

import { type EmailSettings, emailLanguages } from "@cpq-platform/email/settings";
import { Alert, AlertDescription, AlertTitle } from "@cpq-platform/ui/components/alert";
import { Badge } from "@cpq-platform/ui/components/badge";
import { Button } from "@cpq-platform/ui/components/button";
import { Card, CardContent, CardHeader, CardTitle } from "@cpq-platform/ui/components/card";
import { Field, FieldDescription, FieldError, FieldLabel } from "@cpq-platform/ui/components/field";
import { Icon } from "@cpq-platform/ui/components/icon";
import { Input } from "@cpq-platform/ui/components/input";
import { NativeSelect, NativeSelectOption } from "@cpq-platform/ui/components/native-select";
import { PageHeader } from "@cpq-platform/ui/components/page-header";
import { useLocale, useTranslations } from "next-intl";
import { useId, useState, useTransition } from "react";
import { saveEmailAction, sendTestEmailAction } from "../actions";
import { SettingsForm, useSettingsDraft } from "./settings-form";

type Props = {
  values: EmailSettings;
  /** EMAIL_FROM's name and address: what an empty field keeps. */
  base: { name: string; address: string };
  domain: string;
  status: { key: boolean; redirect: "production" | "on" | "missing" };
  canSave: boolean;
  timeZone: string;
  updatedAt: string | null;
  updatedByName: string | null;
};

type Text = "senderName" | "senderAddress" | "replyTo";

/** Board P23's fields, the sending service's state and the test email. */
export function EmailForm({ values, base, domain, status, canSave, timeZone, updatedAt, updatedByName }: Props) {
  const t = useTranslations("PlatformSettings");
  const locale = useLocale();
  const form = useSettingsDraft(values, { at: updatedAt, by: updatedByName }, saveEmailAction);
  const { draft, set, wrong } = form;
  const [test, setTest] = useState<{ ok: boolean; error?: string } | null>(null);
  const [testing, startTest] = useTransition();
  const id = useId();
  const text = (k: Text, placeholder: string, mono: boolean, hint?: string) => (
    <Field data-invalid={wrong === k || undefined}>
      <FieldLabel htmlFor={`${id}-${k}`}>{t(`email.${k}`)}</FieldLabel>
      <Input
        id={`${id}-${k}`}
        mono={mono}
        readOnly={!canSave}
        aria-invalid={wrong === k || undefined}
        placeholder={placeholder}
        value={draft[k]}
        onChange={(e) => set(k, e.target.value)}
      />
      {wrong === k ? (
        <FieldError>{t(`email.invalid.${k}`, { domain })}</FieldError>
      ) : hint ? (
        <FieldDescription size="hint">{hint}</FieldDescription>
      ) : null}
    </Field>
  );
  const redirect = {
    production: <Badge variant="neutral">{t("email.redirectOff")}</Badge>,
    on: <Badge variant="warning">{t("email.redirectOn")}</Badge>,
    missing: <Badge variant="destructive">{t("email.redirectMissing")}</Badge>,
  }[status.redirect];
  return (
    <div className="flex flex-col gap-4.5">
      <PageHeader
        as="h2"
        size="section"
        title={t("sections.email")}
        description={t("email.description")}
        className="max-md:hidden"
        actions={
          canSave ? (
            <Button
              variant="outline"
              disabled={testing}
              onClick={() =>
                startTest(async () => {
                  setTest(await sendTestEmailAction(locale));
                })
              }
            >
              <Icon name="send" />
              {t("email.test")}
            </Button>
          ) : null
        }
      />
      {test?.ok ? (
        <Alert variant="success" appearance="soft-tone">
          <Icon name="circle-check" />
          <AlertTitle>{t("email.testSent")}</AlertTitle>
        </Alert>
      ) : test ? (
        <Alert variant="destructive" appearance="soft-tone">
          <Icon name="circle-alert" />
          <AlertTitle>{t("email.testFailed")}</AlertTitle>
          <AlertDescription>{test.error}</AlertDescription>
        </Alert>
      ) : null}
      <SettingsForm form={form} canSave={canSave} timeZone={timeZone}>
        <div className="grid grid-cols-2 gap-4 max-md:grid-cols-1">
          {text("senderName", base.name, false)}
          {text("senderAddress", base.address, true, t("email.senderAddressHint", { domain }))}
          {text("replyTo", "", true)}
          <Field>
            <FieldLabel htmlFor={`${id}-language`}>{t("email.language")}</FieldLabel>
            <NativeSelect
              id={`${id}-language`}
              width="full"
              disabled={!canSave}
              value={draft.language}
              onChange={(e) => set("language", e.target.value as EmailSettings["language"])}
            >
              {emailLanguages.map((l) => (
                <NativeSelectOption key={l} value={l}>
                  {t(`email.languages.${l}`)}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </Field>
        </div>
        <Card size="board">
          <CardHeader>
            <CardTitle>{t("email.service")}</CardTitle>
          </CardHeader>
          <CardContent gap="board" className="flex flex-col">
            <ul className="m-0 flex list-none flex-col p-0">
              <li className="flex items-center gap-3 border-b border-(--surface-sunken) py-2.5">
                <span className="flex-1 text-label">Resend</span>
                <code className="text-caption text-muted-foreground max-md:hidden">RESEND_API_KEY</code>
                {status.key ? (
                  <Badge variant="success">{t("email.keySet")}</Badge>
                ) : (
                  <Badge variant="warning">{t("email.keyMissing")}</Badge>
                )}
              </li>
              <li className="flex items-center gap-3 border-b border-(--surface-sunken) py-2.5">
                <span className="flex-1 text-label">{t("email.domain")}</span>
                <code className="text-caption text-muted-foreground">{domain}</code>
              </li>
              <li className="flex items-center gap-3 border-b border-(--surface-sunken) py-2.5">
                <span className="flex-1 text-label">{t("email.redirect")}</span>
                <code className="text-caption text-muted-foreground max-md:hidden">EMAIL_DEV_REDIRECT_TO</code>
                {redirect}
              </li>
            </ul>
            <p className="m-0 text-caption text-muted-foreground">{t("email.keysNote")}</p>
          </CardContent>
        </Card>
      </SettingsForm>
    </div>
  );
}
