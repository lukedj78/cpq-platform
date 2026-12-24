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
import { FieldDescription } from "@cpq-platform/ui/components/field";
import { Icon } from "@cpq-platform/ui/components/icon";
import { useTranslations } from "next-intl";
import { type ComponentProps, useState, useTransition } from "react";
import { installPackAction, uninstallPackAction } from "../actions";

/** "Installa", or "Aggiorna a v…" when `update` names the newer version. */
export function InstallPackButton({
  packId,
  name,
  update,
  icon = false,
  ...button
}: {
  packId: string;
  name: string;
  update: number | null;
  /** With the arrow of an update before its words (C30). */
  icon?: boolean;
} & Pick<ComponentProps<typeof Button>, "variant" | "size" | "className">) {
  const t = useTranslations("OrganizationPacks");
  const [failed, setFailed] = useState(false);
  const [pending, start] = useTransition();
  return (
    <>
      <Button
        {...button}
        disabled={pending}
        aria-busy={pending || undefined}
        aria-label={update === null && !pending ? t("installName", { name }) : undefined}
        onClick={() =>
          start(async () => {
            const r = await installPackAction(packId);
            setFailed(!r.ok);
          })
        }
      >
        {icon ? <Icon name="refresh-cw" /> : null}
        {pending ? t("installing") : update === null ? t("install") : t("update", { version: update })}
      </Button>
      {failed ? (
        <FieldDescription tone="destructive" role="alert">
          {t("failed")}
        </FieldDescription>
      ) : null}
    </>
  );
}

/** C30's "Disinstalla", confirmed first: it says what stays. */
export function UninstallPackButton({ packId, name }: { packId: string; name: string }) {
  const t = useTranslations("OrganizationPacks");
  const [open, setOpen] = useState(false);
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
      <Button variant="destructive-outline" onClick={() => setOpen(true)}>
        {t("uninstall.button")}
      </Button>
      <AlertDialogContent variant="destructive">
        <AlertDialogMedia>
          <Icon name="package" />
        </AlertDialogMedia>
        <AlertDialogHeader>
          <AlertDialogTitle>{t("uninstall.title", { name })}</AlertDialogTitle>
          <AlertDialogDescription>{t("uninstall.description")}</AlertDialogDescription>
        </AlertDialogHeader>
        {failed ? (
          <Alert variant="destructive" inset>
            <AlertDescription>{t("failed")}</AlertDescription>
          </Alert>
        ) : null}
        <AlertDialogFooter>
          <AlertDialogCancel>{t("uninstall.cancel")}</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            disabled={pending}
            onClick={(e) => {
              e.preventDefault();
              start(async () => {
                const r = await uninstallPackAction(packId);
                if (!r.ok) return setFailed(true);
                setOpen(false);
              });
            }}
          >
            {t("uninstall.confirm")}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
