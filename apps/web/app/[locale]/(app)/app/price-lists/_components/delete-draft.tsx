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
  AlertDialogTitle,
} from "@cpq-platform/ui/components/alert-dialog";
import { Button } from "@cpq-platform/ui/components/button";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { useRouter } from "@/i18n/navigation";
import { deletePriceListAction } from "../actions";

/** «Elimina» on a price list that was never published (D31): a draft made by mistake does not stay in the list. */
export function DeleteDraftButton({ id, name, size }: { id: string; name: string; size?: "bar" }) {
  const t = useTranslations("PriceLists.delete");
  const router = useRouter();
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
      <Button variant="outline" size={size} onClick={() => setOpen(true)}>
        {t("button")}
      </Button>
      <AlertDialogContent variant="destructive">
        <AlertDialogHeader>
          <AlertDialogTitle>{t("title", { name })}</AlertDialogTitle>
          <AlertDialogDescription>{t("description")}</AlertDialogDescription>
        </AlertDialogHeader>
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
                const r = await deletePriceListAction(id);
                if (!r.ok) return setFailed(true);
                router.replace("/app/price-lists");
              });
            }}
          >
            {t("button")}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
