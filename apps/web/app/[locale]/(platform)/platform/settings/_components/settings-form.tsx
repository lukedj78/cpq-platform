"use client";

import { Alert, AlertDescription, AlertTitle } from "@cpq-platform/ui/components/alert";
import { Button } from "@cpq-platform/ui/components/button";
import { Icon } from "@cpq-platform/ui/components/icon";
import { cn } from "@cpq-platform/ui/lib/cn";
import { useFormatter, useTranslations } from "next-intl";
import { type ReactNode, useState, useTransition } from "react";
import type { SaveResult } from "../actions";

type Last = { at: string | null; by: string | null };

/** What the form's frame needs from the draft. */
type SettingsDraft = {
  dirty: boolean;
  pending: boolean;
  reset: () => void;
  submit: () => void;
  status: { done: boolean; failed: boolean };
  last: Last;
};

/**
 * Boards P21-P26's way of saving a section: a draft of the saved values, the field the server refused, and the
 * last change under the fields. `save` is the section's server action.
 */
export function useSettingsDraft<T extends object>(values: T, last: Last, save: (draft: T) => Promise<SaveResult>) {
  const [draft, setDraft] = useState(values);
  const [saved, setSaved] = useState(values);
  const [changed, setChanged] = useState(last);
  const [done, setDone] = useState(false);
  const [wrong, setWrong] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [pending, start] = useTransition();
  const set = <K extends keyof T>(k: K, v: T[K]) => {
    setDraft((d) => ({ ...d, [k]: v }));
    setDone(false);
    if (wrong === k) setWrong(null);
  };
  const dirty = JSON.stringify(draft) !== JSON.stringify(saved);
  const submit = () =>
    start(async () => {
      setFailed(false);
      const r = await save(draft);
      if (r.ok) {
        setSaved(draft);
        setChanged({ at: r.updatedAt, by: r.updatedByName });
        setDone(true);
      } else if (r.field) setWrong(r.field);
      else setFailed(true);
    });
  return {
    draft,
    set,
    dirty,
    pending,
    wrong,
    reset: () => setDraft(saved),
    submit,
    status: { done, failed },
    last: changed,
  };
}

/** The section's form: the saved or failed alert on top, the fields, then the last change with Annulla and Salva. */
export function SettingsForm({
  form,
  canSave,
  timeZone,
  phoneBar = false,
  children,
}: {
  form: SettingsDraft;
  canSave: boolean;
  /** The platform's time zone (board P21), for the time of the last change. */
  timeZone: string;
  /** On a phone, Salva sits in a bar at the bottom of the screen (board P25, a short page). */
  phoneBar?: boolean;
  children: ReactNode;
}) {
  const t = useTranslations("PlatformSettings");
  const format = useFormatter();
  return (
    <form
      className="flex flex-col gap-4.5"
      onSubmit={(e) => {
        e.preventDefault();
        form.submit();
      }}
    >
      {form.status.done ? (
        <Alert variant="success" appearance="soft-tone">
          <Icon name="circle-check" />
          <AlertTitle>{t("saved")}</AlertTitle>
          <AlertDescription>{t("savedDetail")}</AlertDescription>
        </Alert>
      ) : null}
      {form.status.failed ? (
        <Alert variant="destructive" appearance="soft-tone">
          <Icon name="circle-alert" />
          <AlertTitle>{t("error")}</AlertTitle>
        </Alert>
      ) : null}
      {children}
      <div className="flex items-center gap-3 max-md:flex-col max-md:items-stretch">
        <p className={cn("flex-1 text-caption text-muted-foreground", phoneBar && "max-md:hidden")}>
          {form.last.at
            ? t("lastChange", {
                name: form.last.by ?? "—",
                when: format.dateTime(new Date(form.last.at), {
                  day: "numeric",
                  month: "short",
                  hour: "2-digit",
                  minute: "2-digit",
                  timeZone,
                }),
              })
            : t("neverChanged")}
        </p>
        {canSave ? (
          <>
            <Button
              type="button"
              variant="outline"
              disabled={!form.dirty || form.pending}
              onClick={form.reset}
              className="max-md:hidden"
            >
              {t("cancel")}
            </Button>
            <Button type="submit" disabled={!form.dirty || form.pending} className={cn(phoneBar && "max-md:hidden")}>
              {t("save")}
            </Button>
            {phoneBar ? (
              <div className="fixed inset-x-0 bottom-0 border-t bg-background px-4 pt-3 pb-7 md:hidden">
                <Button type="submit" size="lg" className="w-full" disabled={!form.dirty || form.pending}>
                  {t("save")}
                </Button>
              </div>
            ) : null}
          </>
        ) : null}
      </div>
    </form>
  );
}
