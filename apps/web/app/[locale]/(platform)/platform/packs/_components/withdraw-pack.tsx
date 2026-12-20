"use client";

import { Alert, AlertDescription } from "@cpq-platform/ui/components/alert";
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
import { Field, FieldLabel } from "@cpq-platform/ui/components/field";
import { Icon } from "@cpq-platform/ui/components/icon";
import { NativeSelect, NativeSelectOption } from "@cpq-platform/ui/components/native-select";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useId, useState, useTransition } from "react";
import { withdrawPackAction } from "../actions";

const reasons = ["replaced", "wrong", "sector", "other"] as const;

/**
 * Board P30. A published version leaves the tenants' choice of packs; the products they already
 * started from it are copies and stay as they are.
 */
export function WithdrawPackButton({
  packId,
  name,
  version,
  tenants,
}: {
  packId: string;
  name: string;
  version: number;
  tenants: number;
}) {
  const t = useTranslations("PlatformPacks.withdraw");
  const router = useRouter();
  const id = useId();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<(typeof reasons)[number]>("replaced");
  const [failed, setFailed] = useState(false);
  const [pending, start] = useTransition();
  return (
    <AlertDialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        setFailed(false);
      }}
    >
      <Button variant="ghost" size="sm" onClick={() => setOpen(true)}>
        {t("button")}
      </Button>
      <AlertDialogContent variant="destructive" size="form">
        <AlertDialogMedia>
          <Icon name="archive" />
        </AlertDialogMedia>
        <AlertDialogHeader>
          <AlertDialogTitle>{t("title", { name, version })}</AlertDialogTitle>
          <AlertDialogDescription>{t("description", { count: tenants })}</AlertDialogDescription>
        </AlertDialogHeader>
        <Field>
          <FieldLabel htmlFor={id}>{t("reason")}</FieldLabel>
          <NativeSelect
            id={id}
            width="full"
            value={reason}
            onChange={(e) => setReason(e.target.value as (typeof reasons)[number])}
          >
            {reasons.map((r) => (
              <NativeSelectOption key={r} value={r}>
                {t(`reasons.${r}`)}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </Field>
        {failed ? (
          <Alert variant="destructive" inset>
            <AlertDescription>{t("failed")}</AlertDescription>
          </Alert>
        ) : null}
        <AlertDialogFooter>
          <AlertDialogCancel>{t("cancel")}</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            disabled={pending}
            onClick={(e) => {
              e.preventDefault();
              start(async () => {
                const r = await withdrawPackAction(packId, version, t(`reasons.${reason}`));
                if (!r.ok) return setFailed(true);
                setOpen(false);
                router.refresh();
              });
            }}
          >
            {t("confirm", { version })}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
