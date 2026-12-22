"use client";

import type { DraftView } from "@cpq-platform/services";
import { Alert, AlertAction, AlertDescription } from "@cpq-platform/ui/components/alert";
import { Button } from "@cpq-platform/ui/components/button";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { reviewAction } from "../../actions";
import { PublishDialog } from "./publish-dialog";

export interface ReviewRights {
  edit: boolean;
  approve: boolean;
  publish: boolean;
}
type Settled = { ok: true; data: DraftView } | { ok: false; message: string };

/**
 * What a draft sent for review waits for, wherever the draft is shown: someone else approves it or sends it back, then
 * it is published. Nothing while it is being edited: each page asks for the review in its own way.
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
  onOpenTests,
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
  onOpenTests: () => void;
  size?: "bar";
}) {
  const t = useTranslations("Studio");
  const [publishing, setPublishing] = useState(false);
  if (draft.status === "editing") return null;
  const approves = permissions.approve && draft.status === "in_review" && draft.reviewRequestedBy !== userId;
  return (
    <>
      {draft.status === "in_review" && !approves ? (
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
        onPublished={onPublished}
        onOpenTests={onOpenTests}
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
