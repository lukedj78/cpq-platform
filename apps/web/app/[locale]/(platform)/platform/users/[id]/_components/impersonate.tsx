"use client";

import { Alert, AlertDescription, AlertTitle } from "@cpq-platform/ui/components/alert";
import { Button } from "@cpq-platform/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogMedia,
  DialogTitle,
} from "@cpq-platform/ui/components/dialog";
import { Field, FieldDescription, FieldError, FieldLabel } from "@cpq-platform/ui/components/field";
import { Icon } from "@cpq-platform/ui/components/icon";
import { NativeSelect, NativeSelectOption } from "@cpq-platform/ui/components/native-select";
import { Textarea } from "@cpq-platform/ui/components/textarea";
import { useTranslations } from "next-intl";
import { type ComponentProps, useId, useState, useTransition } from "react";
import { impersonateAction } from "../actions";

const minutes = [15, 30, 60] as const;
type Minutes = (typeof minutes)[number];
type Mode = "read" | "full";

/**
 * Board P19: enter the person's account to see what they see. A reason is required, and it reaches the tenant's
 * register; the access lasts the time chosen and is read-only unless the operator may change users. On a phone the
 * dialog is a drawer.
 */
export function ImpersonateButton({
  userId,
  name,
  organization,
  canFull,
  size,
  organizationId,
  label,
  className,
}: {
  userId: string;
  name: string;
  organization: string | null;
  canFull: boolean;
  size?: ComponentProps<typeof Button>["size"];
  /** The tenant to enter, from its page (board P2); the person's first one otherwise. */
  organizationId?: string;
  /** The button's words in place of «Accedi come <name>» (P2's «Accedi come supporto»). */
  label?: string;
  className?: string;
}) {
  const t = useTranslations("PlatformImpersonate");
  const first = name.split(/\s+/)[0] || name;
  const [open, setOpen] = useState(false);
  const [duration, setDuration] = useState<Minutes>(30);
  const [mode, setMode] = useState<Mode>("read");
  const [reason, setReason] = useState("");
  const [missing, setMissing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const ids = { duration: useId(), mode: useId(), reason: useId() };
  const enter = () => {
    if (!reason.trim()) return setMissing(true);
    setError(null);
    start(async () => {
      const r = await impersonateAction(userId, { reason, minutes: duration, mode, organizationId });
      // A new session: load the app from scratch, as the person.
      if (r.ok) window.location.assign("/app");
      else setError(t("error"));
    });
  };
  return (
    <>
      <Button variant="outline" size={size} className={className} onClick={() => setOpen(true)}>
        <Icon name="user" />
        {label ?? t("open", { name: first })}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent size="form" dock="sheet" closeLabel={t("close")}>
          <DialogHeader>
            <DialogMedia>
              <Icon name="user" />
            </DialogMedia>
            <DialogTitle>{t("title", { name })}</DialogTitle>
          </DialogHeader>
          <Alert variant="warning" appearance="soft-tone" inset>
            <Icon name="triangle-alert" />
            <AlertTitle>{organization ? t("seenBy", { organization }) : t("seenByTenant")}</AlertTitle>
            <AlertDescription>{t("seenHow")}</AlertDescription>
          </Alert>
          <div className="grid gap-3 md:grid-cols-2">
            <Field>
              <FieldLabel htmlFor={ids.duration}>{t("duration")}</FieldLabel>
              <NativeSelect
                id={ids.duration}
                width="full"
                value={String(duration)}
                onChange={(e) => setDuration(Number(e.target.value) as Minutes)}
              >
                {minutes.map((m) => (
                  <NativeSelectOption key={m} value={m}>
                    {t("minutes", { minutes: m })}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            </Field>
            <Field>
              <FieldLabel htmlFor={ids.mode}>{t("mode")}</FieldLabel>
              <NativeSelect id={ids.mode} width="full" value={mode} onChange={(e) => setMode(e.target.value as Mode)}>
                <NativeSelectOption value="read">{t("read")}</NativeSelectOption>
                {canFull ? <NativeSelectOption value="full">{t("full")}</NativeSelectOption> : null}
              </NativeSelect>
            </Field>
          </div>
          <Field data-invalid={missing || undefined}>
            <FieldLabel htmlFor={ids.reason}>{t("reason")}</FieldLabel>
            <Textarea
              id={ids.reason}
              value={reason}
              placeholder={t("reasonPlaceholder")}
              aria-invalid={missing || undefined}
              onChange={(e) => {
                setReason(e.target.value);
                setMissing(false);
              }}
            />
            {missing ? (
              <FieldError>{t("reasonMissing")}</FieldError>
            ) : (
              <FieldDescription size="hint">{t("reasonHint")}</FieldDescription>
            )}
          </Field>
          {error ? <FieldError>{error}</FieldError> : null}
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)} className="max-sm:hidden">
              {t("cancel")}
            </Button>
            <Button disabled={pending} onClick={enter}>
              <Icon name="user" />
              {t("enter", { minutes: duration })}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
