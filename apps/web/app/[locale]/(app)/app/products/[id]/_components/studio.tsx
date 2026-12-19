"use client";

import type { DraftView } from "@cpq-platform/services";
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
import { Badge } from "@cpq-platform/ui/components/badge";
import { Button } from "@cpq-platform/ui/components/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@cpq-platform/ui/components/card";
import { Field, FieldLabel } from "@cpq-platform/ui/components/field";
import { Input } from "@cpq-platform/ui/components/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@cpq-platform/ui/components/tabs";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { useRouter } from "@/i18n/navigation";
import { applyCommandAction, publishAction, reviewAction, undoAction } from "../../actions";
import { AttributesTab } from "./attributes-tab";
import { Diagnostics } from "./diagnostics";
import { LogicTab } from "./logic-tab";
import { PricingTab } from "./pricing-tab";
import { StudioContext } from "./studio-context";
import { type TestCaseRow, TestsTab } from "./tests-tab";
import { type VersionRow, VersionsTab } from "./versions-tab";

type Settled = { ok: true; data: DraftView } | { ok: false; message: string };

/** The product studio: draft state, review and publish actions, tabs, live engine check. */
export function Studio({
  productId,
  initialDraft,
  versions,
  tests,
  permissions,
  userId,
}: {
  productId: string;
  initialDraft: DraftView;
  versions: VersionRow[];
  tests: TestCaseRow[];
  permissions: { edit: boolean; approve: boolean; publish: boolean };
  userId: string;
}) {
  const t = useTranslations("Studio");
  const router = useRouter();
  const [draft, setDraft] = useState(initialDraft);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [publishing, setPublishing] = useState(false);
  const [note, setNote] = useState("");
  const model = draft.document.model;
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

  return (
    <StudioContext.Provider value={{ productId, draft, canEdit: permissions.edit, apply, pending }}>
      <main className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-6 py-10">
        <header className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-medium">{model.label}</h1>
              <Badge variant={draft.status === "editing" ? "outline" : "secondary"}>
                {t(`status.${draft.status}`)}
              </Badge>
            </div>
            <p className="text-sm text-muted-foreground">
              {versions[0] ? t("base", { number: versions[0].number }) : t("baseNone")} ·{" "}
              {t("changes", { count: draft.commandCount })}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {permissions.edit && draft.commandCount > 0 ? (
              <Button variant="ghost" disabled={pending} onClick={() => run(() => undoAction(productId))}>
                {t("undo")}
              </Button>
            ) : null}
            {permissions.edit && draft.status === "editing" ? (
              <Button
                disabled={pending || !draft.publishable}
                onClick={() => run(() => reviewAction(productId, "request"))}
              >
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
          </div>
        </header>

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
              <TabsTrigger value="pricing">{t("tabs.pricing")}</TabsTrigger>
              <TabsTrigger value="tests">{t("tabs.tests")}</TabsTrigger>
              <TabsTrigger value="versions">{t("tabs.versions")}</TabsTrigger>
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
            <TabsContent value="pricing">
              <PricingTab />
            </TabsContent>
            <TabsContent value="tests">
              <TestsTab tests={tests} />
            </TabsContent>
            <TabsContent value="versions">
              <VersionsTab versions={versions} />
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

        <AlertDialog open={publishing} onOpenChange={setPublishing}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>{t("publishTitle", { number: nextNumber })}</AlertDialogTitle>
              <AlertDialogDescription>{t("publishDescription")}</AlertDialogDescription>
            </AlertDialogHeader>
            <Field>
              <FieldLabel htmlFor="publish-note">{t("publishNote")}</FieldLabel>
              <Input id="publish-note" value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} />
            </Field>
            <AlertDialogFooter>
              <AlertDialogCancel>{t("cancel")}</AlertDialogCancel>
              <AlertDialogAction
                onClick={() =>
                  startTransition(async () => {
                    const r = await publishAction(productId, note || undefined);
                    setPublishing(false);
                    if (!r.ok) {
                      setError(r.message);
                      return;
                    }
                    setNote("");
                    router.refresh();
                  })
                }
              >
                {t("publish")}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </main>
    </StudioContext.Provider>
  );
}
