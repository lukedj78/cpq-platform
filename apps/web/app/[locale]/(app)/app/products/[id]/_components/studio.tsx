"use client";

import type { DraftView, PackUpdateSummary } from "@cpq-platform/services";
import { Alert, AlertAction, AlertDescription, AlertTitle } from "@cpq-platform/ui/components/alert";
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
import { Badge } from "@cpq-platform/ui/components/badge";
import { Button } from "@cpq-platform/ui/components/button";
import { buttonClass } from "@cpq-platform/ui/components/button-variants";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@cpq-platform/ui/components/card";
import { Icon } from "@cpq-platform/ui/components/icon";
import { PageHeader } from "@cpq-platform/ui/components/page-header";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@cpq-platform/ui/components/tabs";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { type ReactNode, useState, useTransition } from "react";
import { FramePage } from "@/components/app/app-frame";
import { Link, useRouter } from "@/i18n/navigation";
import { applyCommandAction, discardDraftAction, reviewAction, undoAction } from "../../actions";
import { AttributesTab } from "./attributes-tab";
import { Diagnostics } from "./diagnostics";
import { MapOrList } from "./graph-views";
import { LogicTab } from "./logic-tab";
import { PricingTab } from "./pricing-tab";
import { PublishDialog } from "./publish-dialog";
import { StudioContext, type StudioTab } from "./studio-context";
import { type TestCaseRow, TestsTab } from "./tests-tab";

/** The tabs with a place in the address (`?tab=`); the versions have a page of their own. */
const TABS = ["overview", "editor", "pricing", "drawing", "tests"] as const;

type Settled = { ok: true; data: DraftView } | { ok: false; message: string };

export interface VersionRow {
  id: string;
  number: number;
  note: string | null;
  publishedAt: string;
}

/** The product studio: draft state, review and publish actions, tabs, live engine check. */
export function Studio({
  productId,
  initialDraft,
  versions,
  tests,
  permissions,
  userId,
  code,
  configureHref,
  update,
  overview,
}: {
  productId: string;
  initialDraft: DraftView;
  versions: VersionRow[];
  tests: TestCaseRow[];
  permissions: { edit: boolean; approve: boolean; publish: boolean };
  userId: string;
  /** The product's code (PB-300), over the title. */
  code: string;
  /** Where to configure the published version; null before the first publication. */
  configureHref: string | null;
  /** A newer version of the pack the product came from, when it has something for it (wireframe D45). */
  update: PackUpdateSummary | null;
  /** The overview tab, rendered on the server (wireframe D2). */
  overview: ReactNode;
}) {
  const t = useTranslations("Studio");
  const router = useRouter();
  const [draft, setDraft] = useState(initialDraft);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [publishing, setPublishing] = useState(false);
  const [discarding, setDiscarding] = useState(false);
  // The open tab is in the address: coming back from another page finds it as it was left.
  const asked = useSearchParams().get("tab");
  const tab = TABS.find((x) => x === asked) ?? "overview";
  const model = draft.document.model;
  // The version history is a page of its own (D11), with the studio's tabs over it.
  const openTab = (next: StudioTab) => {
    if (next === "versions") return router.push(`/app/products/${productId}/versions`);
    const url = new URL(window.location.href);
    url.searchParams.set("tab", next);
    window.history.replaceState(null, "", url);
  };
  const nextNumber = (versions[0]?.number ?? 0) + 1;

  const settle = (r: Settled) => {
    if (r.ok) {
      setDraft(r.data);
      setError(null);
      return true;
    }
    setError(r.message);
    return false;
  };

  const apply = (command: unknown) =>
    new Promise<boolean>((resolve) => {
      startTransition(async () => {
        resolve(settle(await applyCommandAction(productId, command)));
      });
    });

  const run = (fn: () => Promise<Settled>) =>
    startTransition(async () => {
      settle(await fn());
    });

  const actions = (
    <span className="flex flex-wrap gap-2">
      {permissions.edit && draft.commandCount > 0 ? (
        <Button variant="ghost" disabled={pending} onClick={() => run(() => undoAction(productId))}>
          {t("undo")}
        </Button>
      ) : null}
      {permissions.edit && draft.commandCount > 0 ? (
        <Button variant="ghost" disabled={pending} onClick={() => setDiscarding(true)}>
          <Icon name="trash" />
          {t("discard")}
        </Button>
      ) : null}
      {permissions.edit && draft.status === "editing" ? (
        <Button disabled={pending || !draft.publishable} onClick={() => run(() => reviewAction(productId, "request"))}>
          {t("requestReview")}
        </Button>
      ) : null}
      {permissions.approve && draft.status !== "editing" ? (
        <Button variant="outline" disabled={pending} onClick={() => run(() => reviewAction(productId, "reject"))}>
          {t("reject")}
        </Button>
      ) : null}
      {permissions.approve && draft.status === "in_review" && draft.reviewRequestedBy !== userId ? (
        <Button disabled={pending} onClick={() => run(() => reviewAction(productId, "approve"))}>
          {t("approve")}
        </Button>
      ) : null}
      {permissions.publish && draft.status === "approved" ? (
        <Button disabled={pending} onClick={() => setPublishing(true)}>
          {t("publish")}
        </Button>
      ) : null}
    </span>
  );

  return (
    <StudioContext.Provider value={{ productId, draft, canEdit: permissions.edit, apply, pending, openTab }}>
      <FramePage crumb={model.label} title={code} detail={model.label} back="/app/products" />
      <main className="flex flex-1 flex-col gap-6 px-10 py-8 max-md:gap-3.5 max-md:p-4">
        <PageHeader
          className="max-md:hidden"
          eyebrow={code}
          title={model.label}
          status={<StudioBadges draft={draft} published={versions[0]?.number ?? null} />}
          actions={
            <>
              <Link href={`/app/products/${productId}/simulate`} className={buttonClass({ variant: "outline" })}>
                <Icon name="play" />
                {t("simulate")}
              </Link>
              {configureHref ? (
                <Link href={configureHref} className={buttonClass({ variant: "outline" })}>
                  <Icon name="sliders-horizontal" />
                  {t("configure")}
                </Link>
              ) : (
                <Button variant="outline" aria-disabled title={t("notPublishedYet")}>
                  <Icon name="sliders-horizontal" />
                  {t("configure")}
                </Button>
              )}
              <Link href={`/app/products/${productId}/editor`} className={buttonClass()}>
                <Icon name="workflow" />
                {t("openEditor")}
              </Link>
            </>
          }
        />
        <span className="flex flex-wrap gap-1.5 md:hidden">
          <StudioBadges draft={draft} published={versions[0]?.number ?? null} changes />
          {update ? (
            <Badge variant="solid">
              <Icon name="arrow-up" />
              {t("packBadge", { pack: update.packName, version: update.to })}
            </Badge>
          ) : null}
        </span>
        {update ? (
          <Alert appearance="accent">
            <Icon name="info" />
            <AlertTitle>{t("packTitle", { pack: update.packName, version: update.to })}</AlertTitle>
            <AlertDescription>
              <span className="max-md:hidden">{t(`packText.${update.blocked ?? "ready"}`, { from: update.from })}</span>
              <span className="md:hidden">{t("packTextShort", { from: update.from })}</span>
            </AlertDescription>
            <AlertAction>
              {/* On a phone the bar at the bottom carries it. */}
              <Link
                href={`/app/products/${productId}/update`}
                className={buttonClass({ variant: "outline", className: "max-md:hidden" })}
              >
                <Icon name="chevron-right" />
                {t("packOpen")}
              </Link>
            </AlertAction>
          </Alert>
        ) : null}

        <Tabs value={tab} onValueChange={(next) => openTab(next as StudioTab)} phone="page">
          <TabsList variant="page">
            <TabsTrigger value="overview">{t("tabs.overview")}</TabsTrigger>
            <TabsTrigger value="editor">{t("tabs.editor")}</TabsTrigger>
            <TabsTrigger value="pricing">{t("tabs.pricing")}</TabsTrigger>
            <TabsTrigger value="drawing" disabled className="max-md:hidden">
              {t("tabs.drawing")}
            </TabsTrigger>
            <TabsTrigger value="tests">{t("tabs.tests")}</TabsTrigger>
            <TabsTrigger value="versions" className="max-md:hidden">
              {t("tabs.versions")}
            </TabsTrigger>
          </TabsList>
          <TabsContent value="overview">{overview}</TabsContent>
          <TabsContent value="editor">
            <div className="flex flex-col gap-4">
              <span className="flex flex-wrap items-center justify-between gap-3">
                <span className="inline-flex max-md:hidden">
                  <MapOrList productId={productId} view="list" />
                </span>
                <span className="me-auto text-label text-muted-foreground">
                  {t(`status.${draft.status}`)} · {t("changes", { count: draft.commandCount })}
                </span>
                {actions}
              </span>
              {error ? (
                <Alert variant="destructive">
                  <AlertDescription>{t("error", { message: error })}</AlertDescription>
                </Alert>
              ) : null}
              {permissions.edit ? null : (
                <Alert>
                  <AlertDescription>{t("readOnly")}</AlertDescription>
                </Alert>
              )}
              <div className="grid gap-6 lg:grid-cols-[1fr_18rem]">
                <Tabs defaultValue="attributes">
                  <TabsList>
                    <TabsTrigger value="attributes">{t("tabs.attributes")}</TabsTrigger>
                    <TabsTrigger value="rules">{t("tabs.rules")}</TabsTrigger>
                    <TabsTrigger value="constraints">{t("tabs.constraints")}</TabsTrigger>
                  </TabsList>
                  <TabsContent value="attributes">
                    <AttributesTab />
                  </TabsContent>
                  <TabsContent value="rules">
                    <LogicTab kind="rules" />
                  </TabsContent>
                  <TabsContent value="constraints">
                    <LogicTab kind="constraints" />
                  </TabsContent>
                </Tabs>
                <Card>
                  <CardHeader>
                    <CardTitle>{t("diagnostics")}</CardTitle>
                    <CardDescription>{draft.publishable ? t("publishable") : t("notPublishable")}</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <Diagnostics diagnostics={draft.diagnostics} />
                  </CardContent>
                </Card>
              </div>
            </div>
          </TabsContent>
          <TabsContent value="pricing">
            <PricingTab />
          </TabsContent>
          <TabsContent value="tests">
            <TestsTab tests={tests} />
          </TabsContent>
        </Tabs>
        {update ? (
          <div className="sticky bottom-0 -mx-4 mt-auto -mb-4 flex gap-2 border-t border-border bg-background px-4 pt-3 pb-7 md:hidden">
            <Link href={`/app/products/${productId}/update`} className={buttonClass({ size: "bar" })}>
              <Icon name="arrow-up" />
              {t("packOpen")}
            </Link>
          </div>
        ) : null}

        <PublishDialog
          open={publishing}
          onOpenChange={setPublishing}
          productId={productId}
          draft={{ number: draft.number, sha: draft.sha, approvedByName: draft.approvedByName }}
          nextNumber={nextNumber}
          onPublished={() => router.refresh()}
          onOpenTests={() => openTab("tests")}
        />
        <AlertDialog open={discarding} onOpenChange={setDiscarding}>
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
                  {versions[0] ? t("discardKept", { number: versions[0].number }) : t("discardNone")}
                </span>
                <span className="md:hidden">
                  {t("discardLost", { count: draft.commandCount })}.{" "}
                  {versions[0] ? t("discardKeptShort", { number: versions[0].number }) : t("discardNone")}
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
                  startTransition(async () => {
                    const r = await discardDraftAction(productId);
                    setDiscarding(false);
                    if (settle(r)) router.refresh();
                  });
                }}
              >
                {t("discardConfirm")}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </main>
    </StudioContext.Provider>
  );
}

/** The product's state on its title line: the published version and the open draft. */
function StudioBadges({
  draft,
  published,
  changes = false,
}: {
  draft: DraftView;
  published: number | null;
  changes?: boolean;
}) {
  const t = useTranslations("Studio");
  return (
    <>
      {published ? (
        <Badge variant="success">{t("publishedBadge", { number: published })}</Badge>
      ) : (
        <Badge variant="neutral">{t("baseNone")}</Badge>
      )}
      {/* A draft with nothing in it is not open: only the published version shows (D45). */}
      {draft.commandCount === 0 && draft.status === "editing" ? null : (
        <Badge variant={draft.status === "in_review" ? "info" : "warning"}>
          {changes
            ? t("draftBadgeChanges", { number: draft.number, count: draft.commandCount })
            : t("draftBadge", { number: draft.number })}
        </Badge>
      )}
    </>
  );
}
