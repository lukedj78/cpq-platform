"use client";

import type { DraftView } from "@cpq-platform/services";
import { Alert, AlertAction, AlertDescription } from "@cpq-platform/ui/components/alert";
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
import { Icon } from "@cpq-platform/ui/components/icon";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { useRouter } from "@/i18n/navigation";
import { reviewAction } from "../../actions";
import { PublishDialog } from "./publish-dialog";
import type { Refused } from "./use-refusal";

export interface ReviewRights {
  edit: boolean;
  approve: boolean;
  publish: boolean;
}
type Settled = { ok: true; data: DraftView } | Refused;

/**
 * What a draft waits for, in the editor and where it is published: to be sent for review, then someone else approves it
 * or sends it back, then it is published.
 */
export function ReviewSteps({
  productId,
  draft,
  permissions,
  userId,
  nextNumber,
  pending,
  run,
  onPublished,
  size,
}: {
  productId: string;
  draft: DraftView;
  permissions: ReviewRights;
  userId: string;
  /** The version it would be published as. */
  nextNumber: number;
  pending: boolean;
  run: (fn: () => Promise<Settled>) => unknown;
  onPublished: () => void;
  size?: "bar";
}) {
  const t = useTranslations("Studio");
  const router = useRouter();
  const [publishing, setPublishing] = useState(false);
  const [approvingOwn, setApprovingOwn] = useState(false);
  if (draft.status === "editing")
    return permissions.edit ? (
      <Button
        size={size}
        disabled={pending || !draft.publishable || draft.commandCount === 0}
        onClick={() => void run(() => reviewAction(productId, "request"))}
      >
        <Icon name="send" />
        {t("sendForReview")}
      </Button>
    ) : null;
  const approves = permissions.approve && draft.status === "in_review" && draft.reviewRequestedBy !== userId;
  // Nobody else could approve (one owner or admin): they approve their own, saying so (Luca, 2026-12-22).
  const approvesOwn =
    permissions.approve && draft.status === "in_review" && draft.reviewRequestedBy === userId && draft.soleApprover;
  return (
    <>
      {draft.status === "in_review" && !approves && !approvesOwn ? (
        <span className="text-label text-muted-foreground">{t("waitingApproval")}</span>
      ) : null}
      {permissions.approve ? (
        <Button
          variant="outline"
          size={size}
          disabled={pending}
          onClick={() => void run(() => reviewAction(productId, "reject"))}
        >
          {t("reject")}
        </Button>
      ) : null}
      {approves ? (
        <Button size={size} disabled={pending} onClick={() => void run(() => reviewAction(productId, "approve"))}>
          {t("approve")}
        </Button>
      ) : null}
      {approvesOwn ? (
        <AlertDialog open={approvingOwn} onOpenChange={setApprovingOwn}>
          <Button size={size} disabled={pending} onClick={() => setApprovingOwn(true)}>
            {t("approveOwn")}
          </Button>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>{t("approveOwnTitle", { draft: draft.number })}</AlertDialogTitle>
              <AlertDialogDescription>{t("approveOwnDescription")}</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>{t("approveOwnCancel")}</AlertDialogCancel>
              <AlertDialogAction onClick={() => void run(() => reviewAction(productId, "approveOwn"))}>
                {t("approveOwn")}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      ) : null}
      {permissions.publish && draft.status === "approved" ? (
        <Button size={size} disabled={pending} onClick={() => setPublishing(true)}>
          {t("publish")}
        </Button>
      ) : null}
      <PublishDialog
        open={publishing}
        onOpenChange={setPublishing}
        productId={productId}
        draft={{ number: draft.number, sha: draft.sha, approvedByName: draft.approvedByName }}
        nextNumber={nextNumber}
        warnings={draft.diagnostics.filter((d) => d.level === "warning").length}
        onPublished={onPublished}
        onOpenTests={() => router.push(`/app/products/${productId}?tab=tests`)}
      />
    </>
  );
}

/** The review a change took the draft out of; null when it was being edited already, or was sent back on purpose. */
export type Reopened = Exclude<DraftView["status"], "editing"> | null;
export const reopenedBy = (before: DraftView, after: DraftView): Reopened =>
  before.status !== "editing" && after.status === "editing" ? before.status : null;

/** Says that a change took the draft out of its review: the badge alone would go unnoticed. */
export function ReopenedAlert({ was, onClose }: { was: Reopened; onClose: () => void }) {
  const t = useTranslations("Studio");
  if (!was) return null;
  return (
    <Alert variant="warning">
      <AlertDescription>{t(`reopened.${was}`)}</AlertDescription>
      <AlertAction>
        <Button variant="ghost" size="sm" onClick={onClose}>
          {t("gotIt")}
        </Button>
      </AlertAction>
    </Alert>
  );
}
