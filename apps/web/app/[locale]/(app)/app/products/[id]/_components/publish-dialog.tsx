"use client";

import { Alert, AlertDescription, AlertTitle } from "@cpq-platform/ui/components/alert";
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
import { DescriptionItem, DescriptionList } from "@cpq-platform/ui/components/description-list";
import { Icon } from "@cpq-platform/ui/components/icon";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState, useTransition } from "react";
import { publishAction, runTestsAction } from "../../actions";

/**
 * Board D27: publishing the approved draft as the next version. The test cases run again when it opens; one failing
 * keeps it from publishing (state Er), as one saved meanwhile does on the server.
 */
export function PublishDialog({
  open,
  onOpenChange,
  productId,
  draft,
  nextNumber,
  warnings,
  onPublished,
  onOpenTests,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  productId: string;
  draft: { number: number; sha: string; approvedByName: string | null };
  nextNumber: number;
  /** What the engine still warns about: it does not stop the publication, but whoever publishes has to know. */
  warnings: number;
  onPublished: () => void;
  /** Where the failing tests are. */
  onOpenTests: () => void;
}) {
  const t = useTranslations("Studio");
  const [check, setCheck] = useState<{ passed: number; total: number; failing: string[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const popup = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    setCheck(null);
    setError(null);
    start(async () => {
      const r = await runTestsAction(productId);
      const results = r.ok ? r.data : [];
      const failing = results.filter((x) => !x.result.passed).map((x) => x.name);
      setCheck({ passed: results.length - failing.length, total: results.length, failing });
    });
  }, [open, productId]);

  const tests = check && check.total > 0 ? `${check.passed}/${check.total}` : t("publishNoTests");
  const blocked = Boolean(check?.failing.length);

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      {/* Focus on the dialog itself: no button looks chosen before the person reads what publishing does. */}
      <AlertDialogContent size="form" ref={popup} initialFocus={() => popup.current}>
        <AlertDialogMedia className="md:hidden">
          <Icon name="circle-check" />
        </AlertDialogMedia>
        <AlertDialogHeader>
          <AlertDialogTitle>
            <span className="max-md:hidden">{t("publishTitle", { draft: draft.number, number: nextNumber })}</span>
            <span className="md:hidden">{t("publishTitleShort", { number: nextNumber })}</span>
          </AlertDialogTitle>
          <AlertDialogDescription>
            <span className="max-md:hidden">{t("publishDescription", { number: nextNumber })}</span>
            <span className="md:hidden">{t("publishDescriptionShort", { number: nextNumber, tests })}</span>
          </AlertDialogDescription>
        </AlertDialogHeader>
        {blocked && check ? (
          <Alert variant="destructive" inset>
            <AlertTitle>{t("publishBlocked")}</AlertTitle>
            <AlertDescription>
              {t("publishFailingTests", { count: check.failing.length, names: check.failing.join(", ") })}
            </AlertDescription>
          </Alert>
        ) : (
          <DescriptionList className="max-md:hidden">
            <DescriptionItem term={t("publishTests")}>{tests}</DescriptionItem>
            <DescriptionItem term={t("publishApprovedBy")} mono={false}>
              {draft.approvedByName ?? "—"}
            </DescriptionItem>
            <DescriptionItem term={t("publishSignature")}>{draft.sha}</DescriptionItem>
          </DescriptionList>
        )}
        {warnings && !blocked ? (
          <Alert variant="warning" inset>
            <AlertTitle>{t("publishWarnings", { count: warnings })}</AlertTitle>
            <AlertDescription>{t("publishWarningsText")}</AlertDescription>
          </Alert>
        ) : null}
        {error ? (
          <Alert variant="destructive" inset>
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        ) : null}
        <AlertDialogFooter>
          <AlertDialogCancel>{t("cancel")}</AlertDialogCancel>
          {blocked ? (
            <AlertDialogAction
              onClick={() => {
                onOpenChange(false);
                onOpenTests();
              }}
            >
              {t("openTests")}
            </AlertDialogAction>
          ) : (
            <AlertDialogAction
              disabled={pending || !check}
              onClick={(e) => {
                e.preventDefault();
                start(async () => {
                  const r = await publishAction(productId);
                  if (!r.ok) {
                    // A test saved meanwhile: show it in the dialog, as the board's Er state.
                    const failing = (r.details as { failing?: { name: string }[] } | undefined)?.failing;
                    if (failing?.length) {
                      setCheck((c) => ({
                        passed: 0,
                        total: c?.total ?? failing.length,
                        failing: failing.map((f) => f.name),
                      }));
                      return;
                    }
                    setError(r.message);
                    return;
                  }
                  onOpenChange(false);
                  onPublished();
                });
              }}
            >
              <Icon name="circle-check" className="max-md:hidden" />
              {t("publishConfirm", { number: nextNumber })}
            </AlertDialogAction>
          )}
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
