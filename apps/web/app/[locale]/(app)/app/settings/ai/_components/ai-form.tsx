"use client";

import { Button } from "@cpq-platform/ui/components/button";
import { Card, CardContent, CardHeader, CardTitle } from "@cpq-platform/ui/components/card";
import { Field, FieldContent, FieldDescription, FieldError, FieldLabel } from "@cpq-platform/ui/components/field";
import { Input } from "@cpq-platform/ui/components/input";
import { NativeSelect, NativeSelectOption } from "@cpq-platform/ui/components/native-select";
import { PageHeader } from "@cpq-platform/ui/components/page-header";
import { Switch } from "@cpq-platform/ui/components/switch";
import { useFormatter, useTranslations } from "next-intl";
import { useId, useState, useTransition } from "react";
import { type AiKeyResult, removeAiKeyAction, saveAiKeyAction } from "../actions";

type Saved = { last4: string; updatedAt: string; by: string | null } | null;
type Problem = Extract<AiKeyResult, { ok: false }>["problem"] | "missing";

/**
 * Wireframe C14: the provider eve uses, the organization's own key (BYOK) and the data rules. The key field never
 * shows a saved key: after saving, only its last four characters come back. While the platform keeps own keys off (board P24) nothing new is entered; a saved key can still be removed. "Salva" saves a typed key, or removes
 * the saved one when the organization's key is turned off.
 */
export function AiForm({ initial, ownAllowed }: { initial: Saved; ownAllowed: boolean }) {
  const t = useTranslations("AiSettings");
  const format = useFormatter();
  const id = useId();
  const [saved, setSaved] = useState<Saved>(initial);
  const [own, setOwn] = useState(initial !== null);
  const [key, setKey] = useState("");
  const [problem, setProblem] = useState<Problem | null>(null);
  const [done, setDone] = useState(false);
  const [pending, start] = useTransition();

  const dirty = own !== (saved !== null) || key.trim() !== "";
  const choose = (next: boolean) => {
    setOwn(next);
    setDone(false);
    setProblem(null);
  };

  const save = () =>
    start(async () => {
      if (own && !key.trim() && !saved) return setProblem("missing");
      const r = own ? (key.trim() ? await saveAiKeyAction(key) : null) : saved ? await removeAiKeyAction() : null;
      if (!r) return;
      if (!r.ok) return setProblem(r.problem);
      setSaved(r.key ? { last4: r.key.last4, updatedAt: new Date(r.key.updatedAt).toISOString(), by: null } : null);
      setKey("");
      setProblem(null);
      setDone(true);
    });

  const keyProblem = problem === "key" || problem === "missing";

  const providerField = (layout: "desk" | "phone") => (
    <Field>
      <FieldLabel htmlFor={`${id}-${layout}-provider`}>{t("provider")}</FieldLabel>
      <NativeSelect
        id={`${id}-${layout}-provider`}
        width="full"
        value={own ? "anthropic" : "platform"}
        onChange={(e) => choose(e.target.value === "anthropic")}
      >
        <NativeSelectOption value="platform">{t("providers.platform")}</NativeSelectOption>
        <NativeSelectOption value="anthropic" disabled={!ownAllowed}>
          {t("providers.anthropic")}
        </NativeSelectOption>
      </NativeSelect>
    </Field>
  );

  const keyField = (layout: "desk" | "phone") => (
    <Field data-invalid={keyProblem || undefined}>
      <FieldLabel htmlFor={`${id}-${layout}-key`}>{t("key")}</FieldLabel>
      <Input
        id={`${id}-${layout}-key`}
        type="password"
        autoComplete="off"
        spellCheck={false}
        disabled={pending || !ownAllowed}
        value={key}
        placeholder={saved ? `sk-ant-…${saved.last4}` : "sk-ant-…"}
        aria-invalid={keyProblem || undefined}
        onChange={(e) => {
          setKey(e.target.value);
          // Typing a key means using it: the switch follows.
          if (e.target.value.trim()) setOwn(true);
          setDone(false);
          if (keyProblem) setProblem(null);
        }}
      />
      {keyProblem ? (
        <FieldError match>{t(problem === "missing" ? "keyMissing" : "keyInvalid")}</FieldError>
      ) : saved ? (
        <FieldDescription size="hint">
          {t(saved.by ? "keySavedBy" : "keySaved", {
            last4: saved.last4,
            by: saved.by ?? "",
            when: format.dateTime(new Date(saved.updatedAt), { day: "numeric", month: "short" }),
          })}
        </FieldDescription>
      ) : key.trim() ? (
        <FieldDescription size="hint">{t("keyHint")}</FieldDescription>
      ) : null}
    </Field>
  );

  const notes = (
    <>
      {done ? (
        <FieldDescription role="status" size="hint">
          {t("saved")}
        </FieldDescription>
      ) : null}
      {problem === "noSecret" || problem === "general" ? (
        <FieldDescription tone="destructive" role="alert">
          {t(problem)}
        </FieldDescription>
      ) : null}
    </>
  );

  return (
    <>
      <div className="flex flex-1 flex-col gap-5 max-md:hidden">
        <PageHeader
          as="h2"
          size="section"
          title={t("title")}
          description={t("description")}
          actions={
            <Button disabled={pending || !dirty} onClick={save}>
              {t("save")}
            </Button>
          }
        />
        {notes}
        <div className="grid grid-cols-2 gap-3.5 max-md:grid-cols-1">
          {providerField("desk")}
          <Field>
            <FieldLabel htmlFor={`${id}-desk-model`}>{t("model")}</FieldLabel>
            <NativeSelect id={`${id}-desk-model`} width="full" defaultValue="recommended">
              <NativeSelectOption value="recommended">{t("recommended")}</NativeSelectOption>
            </NativeSelect>
          </Field>
        </div>
        <Card size="board">
          <CardHeader>
            <CardTitle>{t("byok")}</CardTitle>
          </CardHeader>
          <CardContent gap="board" className="flex flex-col">
            <Field orientation="horizontal" variant="switch">
              <FieldContent>
                <FieldLabel htmlFor={`${id}-desk-own`} variant="name">
                  {t("own")}
                </FieldLabel>
                <FieldDescription size="hint">{t(ownAllowed ? "ownHint" : "ownOff")}</FieldDescription>
              </FieldContent>
              <Switch id={`${id}-desk-own`} checked={own} disabled={!ownAllowed && !own} onCheckedChange={choose} />
            </Field>
            {keyField("desk")}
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
              <Switch id={`${id}-desk-training`} checked disabled />
            </Field>
          </CardContent>
        </Card>
      </div>
      <div className="flex flex-1 flex-col gap-3.5 md:hidden">
        {providerField("phone")}
        <Field orientation="horizontal" variant="switch">
          <FieldLabel htmlFor={`${id}-phone-own`} variant="name" className="flex-1">
            {t("ownShort")}
          </FieldLabel>
          <Switch id={`${id}-phone-own`} checked={own} disabled={!ownAllowed && !own} onCheckedChange={choose} />
        </Field>
        {own ? keyField("phone") : null}
        <Field orientation="horizontal" variant="switch">
          <FieldLabel htmlFor={`${id}-phone-training`} variant="name" className="flex-1">
            {t("noTraining")}
          </FieldLabel>
          <Switch id={`${id}-phone-training`} checked disabled />
        </Field>
        {notes}
        <div className="sticky bottom-0 -mx-4 mt-auto -mb-4 flex gap-2 border-t border-border bg-background px-4 pt-3 pb-7">
          <Button size="bar" disabled={pending || !dirty} onClick={save}>
            {t("save")}
          </Button>
        </div>
      </div>
    </>
  );
}
