"use client";

import type { EveTestProposal, EveTestSource } from "@cpq-platform/services";
import { Badge } from "@cpq-platform/ui/components/badge";
import { Bubble, BubbleContent } from "@cpq-platform/ui/components/bubble";
import { Button } from "@cpq-platform/ui/components/button";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@cpq-platform/ui/components/card";
import { DescriptionItem, DescriptionList } from "@cpq-platform/ui/components/description-list";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@cpq-platform/ui/components/empty";
import { Icon } from "@cpq-platform/ui/components/icon";
import { Message, MessageAvatar, MessageContent } from "@cpq-platform/ui/components/message";
import { Sheet, SheetBody, SheetContent, SheetHeader, SheetTitle } from "@cpq-platform/ui/components/sheet";
import { useLocale, useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { useEve } from "@/components/app/eve-panel";
import { useRouter } from "@/i18n/navigation";
import { modelWords } from "@/lib/model/words";
import { type ActionResult, acceptTestAction, rejectTestAction } from "../../actions";
import { useStudio } from "./studio-context";
import { TestCaseDialog, type TestCaseRow, useTestWords } from "./tests-tab";
import { useRefusal } from "./use-refusal";

/** Board E5 (F4.4): the tests eve proposes, each run on the draft; one joins the product when a person takes it. */
export function ProposedTests({ proposals, code }: { proposals: EveTestProposal[]; code: string }) {
  const t = useTranslations("ProposedTests");
  const ts = useTranslations("Studio");
  const locale = useLocale();
  const router = useRouter();
  const eve = useEve();
  const refusal = useRefusal();
  const { got, money, values: choices } = useTestWords();
  const { draft, canEdit } = useStudio();
  const words = modelWords(draft.document.model, useTranslations("Map"), locale);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<EveTestProposal | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const decide = (fn: () => Promise<ActionResult<void>>) =>
    start(async () => {
      const r = await fn();
      setProblem(r.ok ? null : refusal(r));
      router.refresh();
    });
  const expected = ({ status, values, gross }: EveTestProposal["test"]["expectation"]) =>
    [status && ts(`statuses.${status}`), values && choices(values), gross && money(gross)].filter(Boolean).join(" · ");
  const sourceName = (s: EveTestSource) => {
    if (s.type === "element") return words.called({ kind: s.kind, id: s.elementId });
    if (s.type === "answer") return s.question;
    return s.page === null ? s.document : t("page", { document: s.document, page: s.page });
  };

  return (
    <>
      <Button variant="ai" onClick={() => setOpen(true)}>
        <Icon name="sparkles" />
        {t("open", { count: proposals.length })}
      </Button>
      <Sheet open={open} onOpenChange={setOpen} phoneSide="bottom">
        <SheetContent layout="assistant" showOverlay={false} closeLabel={t("close")} initialFocus="content">
          <SheetHeader>
            <SheetTitle size="record">{t("title")}</SheetTitle>
          </SheetHeader>
          <SheetBody>
            {proposals.length === 0 ? (
              <Empty>
                <EmptyHeader>
                  <EmptyMedia variant="icon">
                    <Icon name="circle-check" />
                  </EmptyMedia>
                  <EmptyTitle>{t("emptyTitle")}</EmptyTitle>
                  <EmptyDescription>{t("emptyText")}</EmptyDescription>
                </EmptyHeader>
                {eve.available && canEdit ? (
                  <Button
                    variant="ai"
                    onClick={() => {
                      setOpen(false);
                      eve.ask(t("ask", { code }));
                    }}
                  >
                    <Icon name="sparkles" />
                    {t("askEve")}
                  </Button>
                ) : null}
              </Empty>
            ) : (
              <Message>
                <MessageAvatar variant="ai">
                  <Icon name="sparkles" />
                </MessageAvatar>
                <MessageContent>
                  <Bubble variant="ghost">
                    <BubbleContent>{t("intro", { count: proposals.length })}</BubbleContent>
                  </Bubble>
                </MessageContent>
              </Message>
            )}
            {problem ? <p className="text-label text-destructive">{problem}</p> : null}
            {proposals.map((p) => (
              <Card key={p.id} variant="ai" size="xs" padding="drawing" gap="xs" data-testid="proposed-test">
                <CardHeader>
                  <div className="flex items-center gap-2">
                    <Badge variant="ai">
                      <Icon name="sparkles" />
                      {t("proposal")}
                    </Badge>
                    <CardTitle size="body">{p.test.name}</CardTitle>
                  </div>
                </CardHeader>
                <DescriptionList>
                  <DescriptionItem term={t("input")} mono>
                    {choices(p.test.selections) || t("noChoice")}
                  </DescriptionItem>
                  <DescriptionItem term={t("expected")} mono>
                    {expected(p.test.expectation)}
                  </DescriptionItem>
                  {p.result && !p.result.passed ? (
                    <DescriptionItem term={t("got")} mono>
                      {p.result.failures.map(got).join(" · ")}
                    </DescriptionItem>
                  ) : null}
                </DescriptionList>
                <CardContent>
                  <span className="flex flex-wrap gap-1.5">
                    {p.sources.map((s) => (
                      <Badge key={JSON.stringify(s)} variant="neutral" title={"quote" in s ? s.quote : undefined}>
                        <Icon name={s.type === "element" ? "workflow" : "file-text"} />
                        {sourceName(s)}
                      </Badge>
                    ))}
                    <Badge variant={p.result === null ? "neutral" : p.result.passed ? "success" : "warning"}>
                      {t(p.result === null ? "cannotRun" : p.result.passed ? "passes" : "differs")}
                    </Badge>
                  </span>
                </CardContent>
                {canEdit ? (
                  <CardFooter>
                    <Button
                      variant="ghost"
                      disabled={pending}
                      aria-label={t("rejectOne", { name: p.test.name })}
                      onClick={() => decide(() => rejectTestAction(p.id))}
                    >
                      {t("reject")}
                    </Button>
                    <Button
                      variant="outline"
                      disabled={pending}
                      aria-label={t("editOne", { name: p.test.name })}
                      onClick={() => setEditing(p)}
                    >
                      {t("edit")}
                    </Button>
                    <Button
                      disabled={pending}
                      aria-label={t("acceptOne", { name: p.test.name })}
                      onClick={() => decide(() => acceptTestAction(p.id))}
                    >
                      {t("accept")}
                    </Button>
                  </CardFooter>
                ) : null}
              </Card>
            ))}
          </SheetBody>
        </SheetContent>
      </Sheet>
      {editing ? (
        <TestCaseDialog
          testCase={{ id: editing.id, ...editing.test } as TestCaseRow}
          save={(input) => acceptTestAction(editing.id, input)}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            router.refresh();
          }}
        />
      ) : null}
    </>
  );
}
