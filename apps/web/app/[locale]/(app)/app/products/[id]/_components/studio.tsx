"use client";

import type { DraftView, EveTestProposal, PackUpdateSummary } from "@cpq-platform/services";
import { Alert, AlertAction, AlertDescription, AlertTitle } from "@cpq-platform/ui/components/alert";
import { Badge } from "@cpq-platform/ui/components/badge";
import { Button } from "@cpq-platform/ui/components/button";
import { buttonClass } from "@cpq-platform/ui/components/button-variants";
import { Icon } from "@cpq-platform/ui/components/icon";
import { PageHeader } from "@cpq-platform/ui/components/page-header";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@cpq-platform/ui/components/tabs";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { type ReactNode, useState, useTransition } from "react";
import { FramePage } from "@/components/app/app-frame";
import { useEveTopic } from "@/components/app/eve-panel";
import { Link, useRouter } from "@/i18n/navigation";
import { applyCommandAction } from "../../actions";
import { ModelFileDialog, type ModelFileView } from "./model-file";
import { type PriceDefaults, PricingTab } from "./pricing-tab";
import { type Reopened, ReopenedAlert, reopenedBy } from "./review-steps";
import { StudioContext, type StudioTab } from "./studio-context";
import { type TestCaseRow, TestsTab } from "./tests-tab";
import { type Refused, useRefusal } from "./use-refusal";

/** The tabs with a place in the address (`?tab=`); the drawing and the versions have a page of their own, and so has the editor. */
const TABS = ["overview", "pricing", "tests"] as const;

type Settled = { ok: true; data: DraftView } | Refused;

export interface VersionRow {
  id: string;
  number: number;
  note: string | null;
  publishedAt: string;
}

/** The product's page: how it stands, its prices, its tests. The model, its review and its publication are the editor's. */
export function Studio({
  productId,
  initialDraft,
  versions,
  tests,
  proposedTests,
  canEdit,
  code,
  configureHref,
  update,
  priceDefaults,
  overview,
}: {
  productId: string;
  initialDraft: DraftView;
  versions: VersionRow[];
  tests: TestCaseRow[];
  /** The tests eve proposes that wait for a person (board E5). */
  proposedTests: EveTestProposal[];
  canEdit: boolean;
  /** The product's code (PB-300), over the title. */
  code: string;
  /** Where to configure the published version; null before the first publication. */
  configureHref: string | null;
  /** A newer version of the pack the product came from, when it has something for it (wireframe D45). */
  update: PackUpdateSummary | null;
  /** What a new price list starts from: the organization's currency and VAT rate (C9). */
  priceDefaults: PriceDefaults;
  /** The overview tab, rendered on the server (wireframe D2). */
  overview: ReactNode;
}) {
  const t = useTranslations("Studio");
  const router = useRouter();
  const [draft, setDraft] = useState(initialDraft);
  const [error, setError] = useState<string | null>(null);
  const refusal = useRefusal();
  const [pending, startTransition] = useTransition();
  const [reopened, setReopened] = useState<Reopened>(null);
  // The open tab is in the address: coming back from another page finds it as it was left.
  const query = useSearchParams();
  const asked = query.get("tab");
  // Board D33 opens over the overview from the settings, the palette or a link: ?model=import, ?model=export.
  const [modelFile, setModelFile] = useState<ModelFileView | null>(
    () => (["import", "export"] as const).find((x) => x === query.get("model")) ?? null,
  );
  const showModelFile = (view: ModelFileView | null) => {
    setModelFile(view);
    const url = new URL(window.location.href);
    if (view) url.searchParams.set("model", view);
    else url.searchParams.delete("model");
    window.history.replaceState(null, "", url);
  };
  const tab = TABS.find((x) => x === asked) ?? "overview";
  const model = draft.document.model;
  // The drawing (D20), the version history (D11) and the settings (D22) are pages of their own, with the studio's tabs over them.
  const openTab = (next: StudioTab) => {
    if (next === "drawing" || next === "versions" || next === "settings")
      return router.push(`/app/products/${productId}/${next}`);
    const url = new URL(window.location.href);
    url.searchParams.set("tab", next);
    window.history.replaceState(null, "", url);
  };
  const settle = (r: Settled) => {
    if (r.ok) {
      setReopened(reopenedBy(draft, r.data));
      setDraft(r.data);
      setError(null);
      return true;
    }
    setError(refusal(r));
    return false;
  };

  const apply = (command: unknown) =>
    new Promise<boolean>((resolve) => {
      startTransition(async () => {
        resolve(settle(await applyCommandAction(productId, command)));
      });
    });

  useEveTopic({ productId, code, draft: t("draftBadge", { number: draft.number }).toLowerCase() });

  // The draft that is the update already: what is left is to review it.
  const taken = update?.blocked === "update_draft";
  const updateHref = `/app/products/${productId}/${taken ? "editor" : "update"}`;

  return (
    <StudioContext.Provider value={{ productId, draft, canEdit, apply, pending, openTab }}>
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
            <AlertTitle>
              {t(taken ? "packDraftTitle" : "packTitle", {
                pack: update.packName,
                version: update.to,
                number: update.openDraft ?? 0,
              })}
            </AlertTitle>
            <AlertDescription>
              <span className="max-md:hidden">{t(`packText.${update.blocked ?? "ready"}`, { from: update.from })}</span>
              <span className="md:hidden">
                {t(taken ? "packText.update_draft" : "packTextShort", { from: update.from })}
              </span>
            </AlertDescription>
            <AlertAction>
              {/* On a phone the bar at the bottom carries it. */}
              <Link href={updateHref} className={buttonClass({ variant: "outline", className: "max-md:hidden" })}>
                <Icon name="chevron-right" />
                {t(taken ? "packDraftOpen" : "packOpen")}
              </Link>
            </AlertAction>
          </Alert>
        ) : null}

        {error ? (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        ) : null}
        <ReopenedAlert was={reopened} onClose={() => setReopened(null)} />
        <Tabs value={tab} onValueChange={(next) => openTab(next as StudioTab)} phone="page">
          <TabsList variant="page">
            <TabsTrigger value="overview">{t("tabs.overview")}</TabsTrigger>
            <TabsTrigger value="pricing">{t("tabs.pricing")}</TabsTrigger>
            <TabsTrigger value="drawing" className="max-md:hidden">
              {t("tabs.drawing")}
            </TabsTrigger>
            <TabsTrigger value="tests">{t("tabs.tests")}</TabsTrigger>
            <TabsTrigger value="versions" className="max-md:hidden">
              {t("tabs.versions")}
            </TabsTrigger>
            <TabsTrigger value="settings" className="max-md:hidden">
              {t("tabs.settings")}
            </TabsTrigger>
          </TabsList>
          <TabsContent value="overview">{overview}</TabsContent>
          <TabsContent value="pricing">
            <PricingTab defaults={priceDefaults} />
          </TabsContent>
          <TabsContent value="tests">
            <TestsTab tests={tests} proposed={proposedTests} code={code} />
          </TabsContent>
        </Tabs>
        <ModelFileDialog
          productId={productId}
          code={code}
          draft={draft}
          canEdit={canEdit}
          view={modelFile}
          onView={showModelFile}
        />
        {update ? (
          <div className="sticky bottom-0 -mx-4 mt-auto -mb-4 flex gap-2 border-t border-border bg-background px-4 pt-3 pb-7 md:hidden">
            <Link href={updateHref} className={buttonClass({ size: "bar" })}>
              <Icon name="arrow-up" />
              {t(taken ? "packDraftOpen" : "packOpen")}
            </Link>
          </div>
        ) : null}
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
          {/* What came with the template is not a change: they are counted from the first published version. */}
          {changes && published !== null
            ? t("draftBadgeChanges", { number: draft.number, count: draft.commandCount })
            : t("draftBadge", { number: draft.number })}
        </Badge>
      )}
    </>
  );
}
