"use client";

import type { Capability, TenantRow } from "@cpq-platform/services";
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
import { Field, FieldDescription, FieldError, FieldLabel } from "@cpq-platform/ui/components/field";
import { Icon } from "@cpq-platform/ui/components/icon";
import { NativeSelect, NativeSelectOption } from "@cpq-platform/ui/components/native-select";
import { Switch } from "@cpq-platform/ui/components/switch";
import { Textarea } from "@cpq-platform/ui/components/textarea";
import { useTranslations } from "next-intl";
import { type ComponentProps, useId, useOptimistic, useState, useTransition } from "react";
import { reactivateTenantAction, setCapabilityAction, setPlanAction, suspendTenantAction } from "../actions";

type ButtonSize = ComponentProps<typeof Button>["size"];

/** Board P2: one function's switch, saved as soon as it moves. Read-only for who may not change functions. */
export function CapabilitySwitch({
  tenantId,
  capability,
  label,
  checked,
  disabled,
}: {
  tenantId: string;
  capability: Capability;
  label: string;
  checked: boolean;
  disabled: boolean;
}) {
  const [on, setOn] = useOptimistic(checked);
  const [pending, start] = useTransition();
  return (
    <Switch
      aria-label={label}
      checked={on}
      disabled={disabled || pending}
      onCheckedChange={(next) =>
        start(async () => {
          setOn(next);
          await setCapabilityAction(tenantId, capability, next);
        })
      }
    />
  );
}

const plans: TenantRow["plan"][] = ["starter", "professional", "enterprise"];

/** Board P2 "Panoramica": the plan, saved as soon as it changes. */
export function PlanField({
  tenantId,
  plan,
  disabled,
}: {
  tenantId: string;
  plan: TenantRow["plan"];
  disabled: boolean;
}) {
  const t = useTranslations("PlatformTenant");
  const names = useTranslations("PlatformTenants.plans");
  const id = useId();
  const [pending, start] = useTransition();
  return (
    <Field>
      <FieldLabel htmlFor={id}>{t("plan")}</FieldLabel>
      <NativeSelect
        id={id}
        width="full"
        defaultValue={plan}
        disabled={disabled || pending}
        onChange={(e) => {
          const next = e.target.value;
          start(async () => {
            await setPlanAction(tenantId, next);
          });
        }}
      >
        {plans.map((p) => (
          <NativeSelectOption key={p} value={p}>
            {names(p)}
          </NativeSelectOption>
        ))}
      </NativeSelect>
      <FieldDescription size="hint">{t("planHint")}</FieldDescription>
    </Field>
  );
}

/** Board P2 "Sospendi": with a reason the tenant's people read on board Z10. */
export function SuspendButton({
  tenantId,
  name,
  size,
  className,
}: {
  tenantId: string;
  name: string;
  size?: ButtonSize;
  className?: string;
}) {
  const t = useTranslations("PlatformTenant");
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [missing, setMissing] = useState(false);
  const [pending, start] = useTransition();
  const id = useId();
  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <Button variant="destructive-outline" size={size} className={className} onClick={() => setOpen(true)}>
        {t("suspend")}
      </Button>
      <AlertDialogContent variant="destructive" size="form">
        <AlertDialogMedia>
          <Icon name="pause" />
        </AlertDialogMedia>
        <AlertDialogHeader>
          <AlertDialogTitle>{t("suspendTitle", { name })}</AlertDialogTitle>
          <AlertDialogDescription>{t("suspendDescription")}</AlertDialogDescription>
        </AlertDialogHeader>
        <Field data-invalid={missing || undefined}>
          <FieldLabel htmlFor={id}>{t("suspendReason")}</FieldLabel>
          <Textarea
            id={id}
            value={reason}
            aria-invalid={missing || undefined}
            onChange={(e) => {
              setReason(e.target.value);
              setMissing(false);
            }}
          />
          {missing ? <FieldError>{t("suspendReasonMissing")}</FieldError> : null}
          <FieldDescription size="hint">{t("suspendReasonHint")}</FieldDescription>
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
                const r = await suspendTenantAction(tenantId, reason);
                if (r.ok) setOpen(false);
              });
            }}
          >
            {t("suspendConfirm")}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

/** Board P2 on a suspended tenant: back to active, with its functions as they were. */
export function ReactivateButton({
  tenantId,
  size,
  className,
}: {
  tenantId: string;
  size?: ButtonSize;
  className?: string;
}) {
  const t = useTranslations("PlatformTenant");
  const [pending, start] = useTransition();
  return (
    <Button
      size={size}
      className={className}
      disabled={pending}
      onClick={() =>
        start(async () => {
          await reactivateTenantAction(tenantId);
        })
      }
    >
      <Icon name="play" />
      {t("reactivate")}
    </Button>
  );
}
