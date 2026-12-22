"use client";

import type { DraftView } from "@cpq-platform/services";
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
import { Icon } from "@cpq-platform/ui/components/icon";
import { useTranslations } from "next-intl";
import { useState } from "react";

/** Wireframe D32: throws the draft's changes away, once the person has read what goes and what stays. */
export function DiscardDraft({
  draft,
  published,
  pending,
  onDiscard,
  size = "icon",
}: {
  draft: DraftView;
  /** The version that stays in use; null before the first one. */
  published: number | null;
  pending: boolean;
  onDiscard: () => Promise<unknown>;
  size?: "icon" | "touch";
}) {
  const t = useTranslations("Studio");
  const [asking, setAsking] = useState(false);
  return (
    <>
      <Button
        variant="ghost"
        size={size}
        aria-label={t("discard")}
        disabled={pending || draft.commandCount === 0}
        onClick={() => setAsking(true)}
      >
        <Icon name="trash" />
      </Button>
      <AlertDialog open={asking} onOpenChange={setAsking}>
        <AlertDialogContent variant="destructive" size="form">
          <AlertDialogMedia>
            <Icon name="trash" />
          </AlertDialogMedia>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("discardTitle", { number: draft.number })}</AlertDialogTitle>
            <AlertDialogDescription>
              <span className="max-md:hidden">
                {t("discardLost", { count: draft.commandCount })}
                {draft.eveCount > 0 ? t("discardEve", { count: draft.eveCount }) : ""}.{" "}
                {published ? t("discardKept", { number: published }) : t("discardNone")}
              </span>
              <span className="md:hidden">
                {t("discardLost", { count: draft.commandCount })}.{" "}
                {published ? t("discardKeptShort", { number: published }) : t("discardNone")}
              </span>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("cancel")}</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={pending}
              onClick={(e) => {
                e.preventDefault();
                void onDiscard().then(() => setAsking(false));
              }}
            >
              {t("discardConfirm")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
