"use client";

import type { DraftDiagnostic, DraftDocument, ModelCommand } from "@cpq-platform/engine";
import type { DraftView, EveProposal } from "@cpq-platform/services";
import { Alert, AlertDescription, AlertTitle } from "@cpq-platform/ui/components/alert";
import { Badge, type BadgeVariant } from "@cpq-platform/ui/components/badge";
import { Button } from "@cpq-platform/ui/components/button";
import { Card } from "@cpq-platform/ui/components/card";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@cpq-platform/ui/components/empty";
import { Icon } from "@cpq-platform/ui/components/icon";
import { PageHeader } from "@cpq-platform/ui/components/page-header";
import { Stat, StatDescription, StatLabel, StatValue } from "@cpq-platform/ui/components/stat";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@cpq-platform/ui/components/table";
import NextLink from "next/link";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { FramePage } from "@/components/app/app-frame";
import { useEveTopic } from "@/components/app/eve-panel";
import { Link, useRouter } from "@/i18n/navigation";
import type { ProposedKind } from "@/lib/model/proposed";
import { type ActionResult, reviewAction } from "../../../actions";
import { useDiagnosticText } from "../../_components/diagnostics";
import { useRefusal } from "../../_components/use-refusal";
import { acceptConfidentAction, acceptProposalAction, rejectProposalAction, rejectRestAction } from "../actions";
import { EditProposalDialog } from "./edit-proposal-dialog";

export interface SourceView {
  kind: "passage" | "answer";
  /** «listino_2027.pdf · p. 14», or the question a person answered. */
  name: string;
  quote: string;
  /** The passage cut at the quoted words; null when its document is gone. */
  passage: { before: string; quote: string; after: string } | null;
  href: string | null;
}

export interface ProposalView {
  id: string;
  title: string;
  kind: ProposedKind;
  command: ModelCommand;
  /** What it says, and what the draft says now when it changes something. */
  text: string;
  before: string | null;
  sources: SourceView[];
  confidence: EveProposal["confidence"];
  conflict: boolean;
  status: EveProposal["status"];
}

const tone: Record<EveProposal["confidence"], BadgeVariant> = {
  high: "success",
  medium: "warning",
  low: "destructive",
};

/** Board F3: eve's proposals one by one, each with its source, and the passage of the chosen one beside them. */
export function ReviewView({
  productId,
  code,
  label,
  draft,
  document,
  documents,
  proposals,
  validIfAll,
  canDecide,
}: {
  productId: string;
  code: string;
  label: string;
  draft: Pick<DraftView, "number" | "publishable" | "status">;
  /** The draft with every open proposal in it. */
  document: DraftDocument;
  /** How many documents the proposals come from. */
  documents: number;
  proposals: ProposalView[];
  validIfAll: boolean;
  canDecide: boolean;
}) {
  const t = useTranslations("AiReview");
  const tk = useTranslations("Map");
  const router = useRouter();
  const refusal = useRefusal();
  const sayDiagnostic = useDiagnosticText(document.model);
  const [pending, start] = useTransition();
  const open = proposals.filter((p) => p.status === "open");
  const accepted = proposals.filter((p) => p.status === "accepted").length;
  const confident = open.filter((p) => p.confidence === "high" && !p.conflict).length;
  const [shown, setShown] = useState<string | null>(null);
  const [editing, setEditing] = useState<ProposalView | null>(null);
  const [problem, setProblem] = useState<{ title: string; text: string } | null>(null);
  const chosen = proposals.find((p) => p.id === shown) ?? open[0] ?? proposals[0];

  useEveTopic({ productId, code, onDraftChanged: () => router.refresh() });

  const why = (r: Extract<ActionResult<unknown>, { ok: false }>): string => {
    const details = r.details as { reason?: string; diagnostics?: DraftDiagnostic[] } | undefined;
    if (details?.reason === "decided") return t("decided");
    if (details?.reason !== "engine") return refusal(r);
    return details.diagnostics?.length ? details.diagnostics.map(sayDiagnostic).join(" ") : r.message;
  };
  const act = <T,>(title: string, fn: () => Promise<ActionResult<T>>, done?: (data: T) => void) =>
    start(async () => {
      setProblem(null);
      const r = await fn();
      if (r.ok) done?.(r.data);
      else setProblem({ title, text: why(r) });
      router.refresh();
    });
  const accept = (p: ProposalView, edit?: ModelCommand) =>
    act(t("refusedTitle", { title: p.title }), () => acceptProposalAction(p.id, edit));
  const reject = (p: ProposalView) => act(t("failedTitle"), () => rejectProposalAction(p.id));
  const kindName = (kind: ProposedKind) =>
    kind === "module" || kind === "attribute" || kind === "rule" || kind === "constraint" || kind === "formula"
      ? tk(`kind.${kind}`)
      : t(`kind.${kind}`);
  const sourceLine = (p: ProposalView) =>
    `${p.sources.map((s) => s.name).join(" · ")}${p.conflict ? ` ${t("conflict")}` : ""}`;

  const frame = (
    <FramePage
      crumb={[{ label: code, href: `/app/products/${productId}` }, t("crumb")]}
      title={t("crumb")}
      detail={code}
      back={`/app/products/${productId}`}
    />
  );
  const mainClass = "flex flex-1 flex-col gap-6 px-10 py-8 max-md:gap-3.5 max-md:p-4";

  if (open.length === 0) {
    const none = proposals.length === 0;
    return (
      <>
        {frame}
        <main className={mainClass}>
          <PageHeader className="max-md:hidden" eyebrow={t("eyebrow", { number: draft.number })} title={label} />
          <Empty>
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <Icon name={none ? "sparkles" : "circle-check"} />
              </EmptyMedia>
              <EmptyTitle>{t(none ? "noneTitle" : "doneTitle")}</EmptyTitle>
              <EmptyDescription>
                {none
                  ? t("noneText")
                  : t("doneText", {
                      accepted,
                      rejected: proposals.length - accepted,
                      number: draft.number,
                      valid: draft.publishable ? "yes" : "no",
                    })}
              </EmptyDescription>
            </EmptyHeader>
            <div className="flex flex-wrap justify-center gap-2">
              {none ? (
                <>
                  <Button variant="outline" render={<Link href={`/app/products/${productId}/interview`} />}>
                    {t("toInterview")}
                  </Button>
                  <Button render={<Link href={`/app/products/${productId}/sources`} />}>{t("toSources")}</Button>
                </>
              ) : (
                <>
                  <Button variant="outline" render={<Link href={`/app/products/${productId}/editor`} />}>
                    {t("toEditor")}
                  </Button>
                  {canDecide && draft.publishable && draft.status === "editing" ? (
                    <Button
                      disabled={pending}
                      onClick={() =>
                        act(
                          t("failedTitle"),
                          () => reviewAction(productId, "request"),
                          () => router.push(`/app/products/${productId}`),
                        )
                      }
                    >
                      <Icon name="send" />
                      {t("toReview")}
                    </Button>
                  ) : null}
                </>
              )}
            </div>
          </Empty>
          {problem ? <Problem {...problem} /> : null}
        </main>
      </>
    );
  }

  return (
    <>
      {frame}
      <main className={mainClass}>
        <PageHeader
          className="max-md:hidden"
          eyebrow={t("eyebrow", { number: draft.number })}
          title={label}
          description={t("intro")}
          actions={
            canDecide ? (
              <>
                <Button
                  variant="outline"
                  disabled={pending}
                  onClick={() => act(t("failedTitle"), () => rejectRestAction(productId))}
                >
                  {t("rejectRest")}
                </Button>
                {confident ? (
                  <Button
                    disabled={pending}
                    onClick={() =>
                      act(
                        t("failedTitle"),
                        () => acceptConfidentAction(productId),
                        ({ left }) => {
                          if (left.length)
                            setProblem({
                              title: t("leftTitle", { count: left.length }),
                              text: left.map((x) => `${x.title}: ${x.reason}`).join(" "),
                            });
                        },
                      )
                    }
                  >
                    <Icon name="check" />
                    {t("acceptConfident", { count: confident })}
                  </Button>
                ) : null}
              </>
            ) : null
          }
        />
        {problem ? <Problem {...problem} /> : null}
        <div className="flex flex-wrap items-center gap-2 max-md:hidden">
          <Badge variant="neutral">{t("total", { count: proposals.length, documents })}</Badge>
          <Badge variant="success">{t("accepted", { count: accepted })}</Badge>
          <Badge variant="warning">{t("open", { count: open.length })}</Badge>
          <Badge variant={validIfAll ? "success" : "destructive"}>
            <Icon name={validIfAll ? "check" : "triangle-alert"} />
            {t(validIfAll ? "validIfAll" : "invalidIfAll")}
          </Badge>
        </div>

        <Card padding="item" className="md:hidden">
          <Stat size="card">
            <StatLabel>{t("toDecide")}</StatLabel>
            <StatValue>{open.length}</StatValue>
            <StatDescription>{t("of", { count: proposals.length })}</StatDescription>
          </Stat>
        </Card>
        <ul className="m-0 flex list-none flex-col gap-3.5 p-0 md:hidden">
          {open.map((p) => (
            <li key={p.id}>
              <Card padding="drawing" gap="xs">
                <span className="flex gap-1.5">
                  <Badge variant="neutral">{kindName(p.kind)}</Badge>
                  <Badge variant={tone[p.confidence]}>{t(`confidence.${p.confidence}`)}</Badge>
                </span>
                <span className="font-label">{p.title}</span>
                <Change proposal={p} />
                <span className="text-mono-label text-muted-foreground">{sourceLine(p)}</span>
                {canDecide ? (
                  <span className="flex gap-1.5">
                    <Button variant="outline" disabled={pending} onClick={() => reject(p)}>
                      {t("reject")}
                    </Button>
                    <Button disabled={pending} onClick={() => accept(p)}>
                      {t("accept")}
                    </Button>
                  </span>
                ) : null}
              </Card>
            </li>
          ))}
        </ul>

        <div className="flex gap-5 max-md:hidden">
          <div className="min-w-0 flex-1">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("columns.kind")}</TableHead>
                  <TableHead>{t("columns.proposal")}</TableHead>
                  <TableHead>{t("columns.confidence")}</TableHead>
                  <TableHead className="text-end">{t("columns.decision")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {proposals.map((p) => (
                  <TableRow key={p.id} data-testid="proposal">
                    <TableCell>
                      <Badge variant="neutral">{kindName(p.kind)}</Badge>
                    </TableCell>
                    <TableCell>
                      <span className="grid justify-items-start">
                        <span className="font-label">{p.title}</span>
                        <Change proposal={p} />
                        <Button
                          variant="link"
                          size="inline"
                          className="mt-0.5"
                          aria-pressed={chosen?.id === p.id}
                          onClick={() => setShown(p.id)}
                        >
                          <span className="inline-flex items-center gap-1 text-mono-label text-muted-foreground">
                            <Icon name="file-text" size={11} />
                            {sourceLine(p)}
                          </span>
                        </Button>
                      </span>
                    </TableCell>
                    <TableCell>
                      <Badge variant={tone[p.confidence]}>{t(`confidence.${p.confidence}`)}</Badge>
                    </TableCell>
                    <TableCell className="text-end">
                      {p.status === "accepted" ? (
                        <Badge variant="success">
                          <Icon name="check" />
                          {t("status.accepted")}
                        </Badge>
                      ) : p.status === "rejected" ? (
                        <Badge variant="neutral">{t("status.rejected")}</Badge>
                      ) : canDecide ? (
                        <span className="flex justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            disabled={pending}
                            aria-label={t("rejectOne", { title: p.title })}
                            onClick={() => reject(p)}
                          >
                            <Icon name="x" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            disabled={pending}
                            aria-label={t("editOne", { title: p.title })}
                            onClick={() => setEditing(p)}
                          >
                            <Icon name="pencil" />
                          </Button>
                          <Button
                            variant="outline"
                            size="icon"
                            disabled={pending}
                            aria-label={t("acceptOne", { title: p.title })}
                            onClick={() => accept(p)}
                          >
                            <Icon name="check" />
                          </Button>
                        </span>
                      ) : (
                        <Badge variant="warning">{t("status.open")}</Badge>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          {chosen ? (
            <Card padding="item" gap="snug" className="w-92.5 flex-none self-stretch" data-testid="passage">
              {chosen.sources.map((s) => (
                <Source key={`${s.name}${s.quote}`} source={s} title={chosen.title} />
              ))}
            </Card>
          ) : null}
        </div>
      </main>
      {editing ? (
        <EditProposalDialog
          title={editing.title}
          command={editing.command}
          document={document}
          onClose={() => setEditing(null)}
          onAccept={(command) => {
            accept(editing, command);
            setEditing(null);
          }}
        />
      ) : null}
    </>
  );
}

function Problem({ title, text }: { title: string; text: string }) {
  return (
    <Alert variant="destructive" appearance="soft" role="alert">
      <Icon name="triangle-alert" />
      <AlertTitle>{title}</AlertTitle>
      <AlertDescription>{text}</AlertDescription>
    </Alert>
  );
}

/** What the change says; when it alters something, what the draft says now, struck through, before it. */
function Change({ proposal }: { proposal: ProposalView }) {
  const t = useTranslations("AiReview");
  return (
    <span className="font-mono text-caption text-ink-quiet">
      {proposal.before === null ? null : (
        <>
          <span className="sr-only">{t("was")} </span>
          <del>{proposal.before}</del>{" "}
        </>
      )}
      {proposal.text}
    </span>
  );
}

/** The passage a proposal comes from, the quoted words marked, and its document a click away. */
function Source({ source, title }: { source: SourceView; title: string }) {
  const t = useTranslations("AiReview");
  return (
    <>
      <span className="flex items-center gap-2">
        <span className="min-w-0 flex-1 truncate font-mono text-caption">{source.name}</span>
        {source.href ? (
          <Button
            variant="ghost"
            render={<NextLink href={source.href} target="_blank" rel="noopener" prefetch={false} />}
          >
            <Icon name="eye" />
            {t("openDocument")}
          </Button>
        ) : null}
      </span>
      <Card variant="passage">
        {source.passage?.before}
        <mark>{source.passage?.quote ?? source.quote}</mark>
        {source.passage?.after}
      </Card>
      <span className="text-caption text-muted-foreground">
        {t(source.kind === "answer" ? "answerHint" : source.passage ? "passageHint" : "goneHint", { title })}
      </span>
    </>
  );
}
