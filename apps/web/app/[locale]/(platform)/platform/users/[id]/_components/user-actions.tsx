"use client";

import type { PlatformRole } from "@cpq-platform/auth/permissions";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogMedia,
  AlertDialogTitle,
} from "@cpq-platform/ui/components/alert-dialog";
import { Button } from "@cpq-platform/ui/components/button";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@cpq-platform/ui/components/empty";
import { Field, FieldDescription, FieldError, FieldLabel } from "@cpq-platform/ui/components/field";
import { Icon } from "@cpq-platform/ui/components/icon";
import { NativeSelect, NativeSelectOption } from "@cpq-platform/ui/components/native-select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@cpq-platform/ui/components/tabs";
import { Textarea } from "@cpq-platform/ui/components/textarea";
import { useTranslations } from "next-intl";
import { type ComponentProps, type ReactNode, useId, useState, useTransition } from "react";
import { banUserAction, revokeSessionsAction, setPlatformRoleAction, unbanUserAction } from "../actions";

type ButtonSize = ComponentProps<typeof Button>["size"];

/** Board P17's tabs: the overview, and the person's record, empty until the platform's register exists. */
export function UserTabs({ children }: { children: ReactNode }) {
  const t = useTranslations("PlatformUser");
  return (
    <Tabs defaultValue="overview" phone="page">
      <TabsList variant="page" className="max-md:hidden">
        <TabsTrigger value="overview">{t("overview")}</TabsTrigger>
        <TabsTrigger value="log">{t("log")}</TabsTrigger>
      </TabsList>
      <TabsContent value="overview">{children}</TabsContent>
      <TabsContent value="log">
        <Empty>
          <EmptyHeader>
            <EmptyTitle>{t("logTitle")}</EmptyTitle>
            <EmptyDescription>{t("logSoon")}</EmptyDescription>
          </EmptyHeader>
        </Empty>
      </TabsContent>
    </Tabs>
  );
}

export function RevokeAllButton({ userId }: { userId: string }) {
  const t = useTranslations("PlatformUser");
  const [pending, start] = useTransition();
  return (
    <Button
      variant="outline"
      disabled={pending}
      onClick={() =>
        start(async () => {
          await revokeSessionsAction(userId);
        })
      }
    >
      <Icon name="log-out" />
      {t("revokeAll")}
    </Button>
  );
}

export function CloseSession({ userId, sessionId }: { userId: string; sessionId: string }) {
  const t = useTranslations("PlatformUser");
  const [pending, start] = useTransition();
  return (
    <Button
      variant="ghost"
      disabled={pending}
      onClick={() =>
        start(async () => {
          await revokeSessionsAction(userId, sessionId);
        })
      }
    >
      {t("closeSession")}
    </Button>
  );
}

export function UnbanButton({ userId, variant, size }: { userId: string; variant: "default"; size?: ButtonSize }) {
  const t = useTranslations("PlatformUser");
  const [pending, start] = useTransition();
  return (
    <Button
      variant={variant}
      size={size}
      disabled={pending}
      onClick={() =>
        start(async () => {
          await unbanUserAction(userId);
        })
      }
    >
      <Icon name="lock-open" />
      {t("unban")}
    </Button>
  );
}

const durations = ["forever", "1", "7", "30"] as const;

/** Board P18: how long and why; the sessions close with the block. */
export function BanButton({
  userId,
  name,
  sessions,
  size,
}: {
  userId: string;
  name: string;
  sessions: number;
  size?: ButtonSize;
}) {
  const t = useTranslations("PlatformUser");
  const [open, setOpen] = useState(false);
  const [duration, setDuration] = useState<(typeof durations)[number]>("forever");
  const [reason, setReason] = useState("");
  const [missing, setMissing] = useState(false);
  const [pending, start] = useTransition();
  const ids = { duration: useId(), reason: useId() };
  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <Button variant="destructive-outline" size={size} onClick={() => setOpen(true)}>
        <Icon name="user-x" />
        {t("ban")}
      </Button>
      <AlertDialogContent variant="destructive" size="form">
        <AlertDialogMedia>
          <Icon name="user-x" />
        </AlertDialogMedia>
        <AlertDialogHeader>
          <AlertDialogTitle>{t("banTitle", { name })}</AlertDialogTitle>
          <AlertDialogDescription>{t("banDescription", { count: sessions })}</AlertDialogDescription>
        </AlertDialogHeader>
        <Field>
          <FieldLabel htmlFor={ids.duration}>{t("banFor")}</FieldLabel>
          <NativeSelect
            id={ids.duration}
            width="full"
            value={duration}
            onChange={(e) => setDuration(e.target.value as (typeof durations)[number])}
          >
            {durations.map((d) => (
              <NativeSelectOption key={d} value={d}>
                {t(`banDuration.${d}`)}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </Field>
        <Field data-invalid={missing || undefined}>
          <FieldLabel htmlFor={ids.reason}>{t("banReason")}</FieldLabel>
          <Textarea
            id={ids.reason}
            value={reason}
            aria-invalid={missing || undefined}
            onChange={(e) => {
              setReason(e.target.value);
              setMissing(false);
            }}
          />
          {missing ? <FieldError>{t("banReasonMissing")}</FieldError> : null}
          <FieldDescription size="caption">{t("banReasonHint")}</FieldDescription>
        </Field>
        <AlertDialogFooter>
          <AlertDialogCancel>{t("cancel")}</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            disabled={pending}
            onClick={(e) => {
              e.preventDefault();
              if (!reason.trim()) return setMissing(true);
              start(async () => {
                const r = await banUserAction(userId, {
                  reason,
                  days: duration === "forever" ? null : Number(duration),
                });
                if (r.ok) setOpen(false);
              });
            }}
          >
            {t("banConfirm")}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

const platformRoles: PlatformRole[] = ["platform-owner", "platform-admin", "support", "platform-viewer"];

/** Board P17: the platform role, saved as soon as it changes. Only who may give roles can change it. */
export function PlatformRoleField({
  userId,
  role,
  disabled,
}: {
  userId: string;
  role: PlatformRole | null;
  disabled: boolean;
}) {
  const t = useTranslations("PlatformUser");
  const roles = useTranslations("PlatformRoles");
  const id = useId();
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <Field data-invalid={error ? true : undefined}>
      <FieldLabel htmlFor={id}>{t("role")}</FieldLabel>
      <NativeSelect
        id={id}
        width="full"
        defaultValue={role ?? ""}
        disabled={disabled || pending}
        onChange={(e) => {
          const next = (e.target.value || null) as PlatformRole | null;
          setError(null);
          start(async () => {
            const r = await setPlatformRoleAction(userId, next);
            if (!r.ok) setError(r.code === "conflict" ? t("lastOwner") : t("roleError"));
          });
        }}
      >
        <NativeSelectOption value="">{t("noRole")}</NativeSelectOption>
        {platformRoles.map((r) => (
          <NativeSelectOption key={r} value={r}>
            {roles(r)}
          </NativeSelectOption>
        ))}
      </NativeSelect>
      {error ? <FieldError>{error}</FieldError> : null}
      <FieldDescription size="caption">{t("roleHint")}</FieldDescription>
    </Field>
  );
}
