"use client";

import type { Expr, SelectionValue } from "@cpq-platform/engine";
import type { EveQuestion } from "@cpq-platform/services";
import { Badge } from "@cpq-platform/ui/components/badge";
import { Bubble, BubbleContent } from "@cpq-platform/ui/components/bubble";
import { Button } from "@cpq-platform/ui/components/button";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@cpq-platform/ui/components/card";
import { DescriptionItem, DescriptionList } from "@cpq-platform/ui/components/description-list";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@cpq-platform/ui/components/empty";
import { Icon } from "@cpq-platform/ui/components/icon";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupTextarea,
} from "@cpq-platform/ui/components/input-group";
import { Message, MessageAvatar, MessageContent } from "@cpq-platform/ui/components/message";
import { SegmentedControl, SegmentedControlItem } from "@cpq-platform/ui/components/segmented-control";
import { Sheet, SheetBody, SheetContent, SheetHeader, SheetTitle } from "@cpq-platform/ui/components/sheet";
import { ClientError } from "eve/client/errors";
import { type EveMessagePart, useEveAgent } from "eve/react";
import { useLocale, useTranslations } from "next-intl";
import { createContext, use, useEffect, useRef, useState } from "react";
import { exprText } from "@/lib/model/expr-text";
import { EveConfigurationCard } from "./eve-configuration-card";
import { EveProposalDialog } from "./eve-proposal-dialog";
import { answerQuestionAction, dismissQuestionAction, openQuestionsAction } from "./eve-question-actions";
import { EveQuestionCard } from "./eve-question-card";

/**
 * Board F1: eve beside the page, where a person asks for a change to the model and says yes or no to each one eve
 * proposes (F4.12, ADR 0002: eve proposes, the engine decides, a person accepts). A proposal is eve's apply_change
 * call waiting for the person: Accetta lets it run, Rifiuta declines it, Modifica declines it and asks what to change.
 */

/** Board G9 (F4.9): a configurator in view, where eve proposes values and the person applies them. */
type EveConfigure = {
  /** The choices made so far, sent to eve with each message. */
  selections: Record<string, SelectionValue>;
  /** What the engine says about proposed values on top of the choices made: labels, status and price. */
  preview: (proposed: Record<string, SelectionValue>) => ConfigurePreview;
  apply: (proposed: Record<string, SelectionValue>) => void;
};
type ConfigurePreview = {
  status: "valid" | "validWithWarnings" | "incomplete" | "invalid";
  rows: [string, string][];
  price: string | null;
  source: string;
};

/** What the page in view is about, so eve knows which product and draft (or configuration) the person means. */
type EveTopic = {
  productId: string;
  code: string;
  draft?: string;
  onDraftChanged?: () => void;
  /** F3.7.11: the change eve proposes and the person has not answered yet, or null; the map draws it. */
  onProposal?: (command: unknown | null) => void;
  configure?: EveConfigure;
  /** Changes whenever what the page shows changes, so the panel shows it again. */
  revision?: string;
};

type EveFrame = {
  available: boolean;
  open: boolean;
  toggle: () => void;
  /** Opens the panel with these words in the composer, for the person to send (the palette, board C23). */
  ask: (text: string) => void;
  setTopic: (topic: EveTopic | null) => void;
};

const EveContext = createContext<EveFrame>({
  available: false,
  open: false,
  toggle: () => {},
  ask: () => {},
  setTopic: () => {},
});

/** The frame's eve: whether the person may use it, whether the panel is open, and what the page is about. */
function useEveFrame(available: boolean) {
  const [open, setOpen] = useState(false);
  const [topic, setTopic] = useState<EveTopic | null>(null);
  const [asked, setAsked] = useState<{ text: string } | null>(null);
  const frame: EveFrame = {
    available,
    open: available && open,
    toggle: () => {
      setAsked(null);
      setOpen((o) => !o);
    },
    ask: (text) => {
      setAsked({ text });
      setOpen(true);
    },
    setTopic,
  };
  return { frame, topic, asked, close: () => setOpen(false) };
}

const useEve = () => use(EveContext);

/** A page tells eve what it shows while it is in view. */
function useEveTopic(topic: EveTopic | null) {
  const { setTopic } = useEve();
  const latest = useRef(topic);
  latest.current = topic;
  const productId = topic?.productId;
  const code = topic?.code ?? "";
  const draft = topic?.draft;
  const configures = topic?.configure !== undefined;
  const revision = topic?.revision;
  useEffect(() => {
    if (!productId) return;
    const configure: EveConfigure | undefined = configures
      ? {
          selections: latest.current?.configure?.selections ?? {},
          preview: (p) =>
            latest.current?.configure?.preview(p) ?? { status: "incomplete", rows: [], price: null, source: "" },
          apply: (p) => latest.current?.configure?.apply(p),
        }
      : undefined;
    setTopic({
      productId,
      code,
      ...(draft !== undefined ? { draft } : {}),
      onDraftChanged: () => latest.current?.onDraftChanged?.(),
      onProposal: (command) => latest.current?.onProposal?.(command),
      ...(configure ? { configure, revision } : {}),
    });
  }, [productId, code, draft, configures, revision, setTopic]);
  useEffect(() => () => setTopic(null), [setTopic]);
}

type ToolPart = Extract<EveMessagePart, { type: "tool" }>;
type Proposal = { productId: string; command: Record<string, unknown>; summary: string };

const proposalOf = (part: ToolPart): Proposal | null => {
  if (part.name !== "apply_change" || part.state === "streaming") return null;
  const input = part.input as Partial<Proposal> | undefined;
  return input?.command && typeof input.summary === "string" ? (input as Proposal) : null;
};

/** The conversation goes on where it was when the panel opens again, in this tab and this company. */
const savedSession = (key: string) => {
  const id = window.sessionStorage.getItem(key);
  // From the start of its stream: the whole conversation is replayed, not only what came after.
  return id ? { sessionId: id, streamIndex: 0 } : undefined;
};

type Rule = { when?: Expr; actions?: { do: string; attr: string; values?: unknown[]; value?: unknown }[] };

/** What a proposal changes, as the editor names it: a Rule's condition and effect, else its command and element. */
function useProposalRows() {
  const t = useTranslations("Eve");
  const locale = useLocale();
  return (command: Record<string, unknown>): [string, string][] => {
    const rule = (command.rule ?? null) as Rule | null;
    if (rule?.when && rule.actions?.length) {
      const effect = rule.actions
        .map((a) =>
          a.do === "require"
            ? t("require", { attr: a.attr, values: (a.values ?? []).join(" | ") })
            : a.do === "exclude"
              ? t("exclude", { attr: a.attr, values: (a.values ?? []).join(" | ") })
              : a.do === "setDefault"
                ? t("setDefault", { attr: a.attr, value: String(a.value) })
                : t("hide", { attr: a.attr }),
        )
        .join(", ");
      return [
        [t("when"), exprText(rule.when, locale)],
        [t("then"), effect],
      ];
    }
    const element = Object.entries(command).find(([k]) => k !== "type")?.[1] as { id?: unknown } | undefined;
    return [
      [t("command"), String(command.type)],
      ...(element && typeof element === "object" && element.id
        ? [[t("element"), String(element.id)] as [string, string]]
        : []),
    ];
  };
}

function EvePanel({
  topic,
  asked,
  onClose,
  storageKey,
}: {
  topic: EveTopic | null;
  /** What the person wrote elsewhere for eve: it waits in the composer. */
  asked: { text: string } | null;
  onClose: () => void;
  storageKey: string;
}) {
  const t = useTranslations("Eve");
  const [initialSession] = useState(() => savedSession(storageKey));
  const agent = useEveAgent({
    initialSession,
    resume: initialSession !== undefined,
    onSessionChange: (session) => {
      if (session) window.sessionStorage.setItem(storageKey, session.sessionId);
      else window.sessionStorage.removeItem(storageKey);
    },
  });
  const [text, setText] = useState("");
  const composer = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    if (!asked) return;
    setText(asked.text);
    composer.current?.focus();
  }, [asked]);
  const busy = agent.status !== "idle";
  const rowsOf = useProposalRows();
  // Board G9: in a configurator eve proposes values, and the person applies or discards each proposal here.
  const configure = topic?.configure;
  const tc = useTranslations("EveConfigure");
  const [answered, setAnswered] = useState<Record<string, "applied" | "discarded">>({});

  // A change eve applied after the person's yes: the page shows the draft again.
  const applied = useRef(new Set<string>());
  useEffect(() => {
    for (const message of agent.messages)
      for (const part of message.parts)
        if (
          part.type === "tool" &&
          part.name === "apply_change" &&
          part.state === "completed" &&
          !applied.current.has(part.callId)
        ) {
          applied.current.add(part.callId);
          topic?.onDraftChanged?.();
        }
  }, [agent.messages, topic]);

  // Board F4: what eve asked and nobody answered yet, read again after each turn of hers.
  const tq = useTranslations("EveQuestions");
  const [view, setView] = useState("chat");
  const [questions, setQuestions] = useState<EveQuestion[]>([]);
  const [failed, setFailed] = useState(false);
  const asksAbout = configure ? undefined : topic?.productId;
  useEffect(() => {
    if (!asksAbout) {
      setQuestions([]);
      setView("chat");
      return;
    }
    if (busy) return;
    let current = true;
    void openQuestionsAction(asksAbout).then((r) => {
      if (current && r.ok) setQuestions(r.data);
    });
    return () => {
      current = false;
    };
  }, [asksAbout, busy]);
  const settle = async (q: EveQuestion, answer: string | null) => {
    const r = await (answer === null ? dismissQuestionAction(q.id) : answerQuestionAction(q.id, answer));
    setFailed(!r.ok);
    if (!r.ok) return;
    setQuestions((all) => all.filter((x) => x.id !== q.id));
    // The answer is saved: eve files what follows from it, quoting it.
    if (answer !== null && topic)
      void agent.send(answer, {
        clientContext: { page: "questions", productId: topic.productId, questionId: q.id, question: q.question },
      });
  };

  const send = (message: string) => {
    const said = message.trim();
    if (!said || agent.status === "resuming") return;
    setText("");
    setView("chat");
    void agent.send(
      said,
      configure && topic
        ? {
            clientContext: {
              page: "configure",
              productId: topic.productId,
              product: topic.code,
              selections: configure.selections,
            },
          }
        : topic
          ? {
              clientContext: {
                page: "editor",
                productId: topic.productId,
                product: topic.code,
                draft: topic.draft ?? "",
              },
            }
          : undefined,
    );
  };
  const answer = (interactionId: string, optionId: "approve" | "deny") =>
    void agent.respond([{ interactionId, optionId }]);

  // Board F5: a proposal waiting for the person opens over the page once, with what the engine says it does.
  const [shown, setShown] = useState<string | null>(null);
  const seen = useRef(new Set<string>());
  let lastAsked: string | null = null;
  let waitingProposal: { callId: string; proposal: Proposal; interactionId: string; asked: string | null } | null =
    null;
  for (const message of agent.messages)
    for (const part of message.parts) {
      if (message.role === "user" && part.type === "text" && part.text.trim()) lastAsked = part.text.trim();
      if (part.type !== "tool") continue;
      const proposal = proposalOf(part);
      const i = part.interaction;
      if (proposal && i?.status === "open" && i.answer === undefined)
        waitingProposal = { callId: part.callId, proposal, interactionId: i.interactionId, asked: lastAsked };
    }
  const waitingCall = waitingProposal?.callId ?? null;
  // F3.7.11: the page shows the waiting change on its map, until it is answered or the panel closes.
  const waitingCommand = waitingProposal?.proposal.command;
  const tell = topic?.onProposal;
  // biome-ignore lint/correctness/useExhaustiveDependencies: the call names its command
  useEffect(() => {
    tell?.(waitingCall ? waitingCommand : null);
    return () => tell?.(null);
  }, [waitingCall, tell]);
  useEffect(() => {
    if (waitingCall && !seen.current.has(waitingCall)) {
      seen.current.add(waitingCall);
      setShown(waitingCall);
    }
  }, [waitingCall]);

  const body = (
    <div className={configure ? "flex flex-col gap-4" : "flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 py-4"}>
      {/* Sources (F4.2) have a page of their own; here they keep the board's place and say so. */}
      {configure ? null : (
        <SegmentedControl<string>
          size="sm"
          value={view}
          onValueChange={(v) => v && setView(v)}
          aria-label={t("views")}
          className="self-start"
        >
          <SegmentedControlItem value="chat">{t("chat")}</SegmentedControlItem>
          <SegmentedControlItem value="questions" disabled={!asksAbout}>
            {tq("tab", { count: questions.length })}
          </SegmentedControlItem>
          <SegmentedControlItem value="sources" disabled title={t("soon")}>
            {t("sources")}
          </SegmentedControlItem>
        </SegmentedControl>
      )}
      {view === "questions" ? (
        <>
          {questions.length === 0 ? (
            <Empty>
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <Icon name="circle-check" />
                </EmptyMedia>
                <EmptyTitle>{tq("emptyTitle")}</EmptyTitle>
                <EmptyDescription>{tq("emptyText")}</EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : null}
          {failed ? <p className="text-label text-destructive">{tq("failed")}</p> : null}
          {questions.map((q) => (
            <EveQuestionCard
              key={q.id}
              question={q}
              disabled={busy}
              onAnswer={(answer) => void settle(q, answer)}
              onDismiss={() => void settle(q, null)}
            />
          ))}
        </>
      ) : null}
      {view === "chat" && agent.messages.length === 0 ? (
        <p className="text-label text-muted-foreground">{configure ? tc("empty") : t("empty")}</p>
      ) : null}
      {(view === "chat" ? agent.messages : []).map((message) =>
        message.parts.map((part, index) => {
          const key = `${message.id}-${index}`;
          if (part.type === "text" && part.text.trim())
            return message.role === "user" ? (
              <Message key={key} align="end">
                <MessageContent>
                  <Bubble variant="muted" align="end">
                    <BubbleContent>{part.text}</BubbleContent>
                  </Bubble>
                </MessageContent>
              </Message>
            ) : (
              <Message key={key}>
                <MessageAvatar variant="ai">
                  <Icon name="sparkles" />
                </MessageAvatar>
                <MessageContent>
                  <Bubble variant="ghost">
                    <BubbleContent>{part.text}</BubbleContent>
                  </Bubble>
                </MessageContent>
              </Message>
            );
          if (part.type !== "tool") return null;
          if (configure && part.name === "propose_configuration" && part.state === "completed") {
            const proposed = (part.input as { selections?: Record<string, SelectionValue> } | undefined)?.selections;
            if (!proposed || Object.keys(proposed).length === 0) return null;
            const preview = configure.preview(proposed);
            return (
              <EveConfigurationCard
                key={key}
                {...preview}
                outcome={answered[part.callId] ?? null}
                onApply={() => {
                  configure.apply(proposed);
                  setAnswered((a) => ({ ...a, [part.callId]: "applied" }));
                }}
                onDiscard={() => setAnswered((a) => ({ ...a, [part.callId]: "discarded" }))}
              />
            );
          }
          const proposal = proposalOf(part);
          if (!proposal) return null;
          const asked = part.interaction;
          const waiting = asked?.status === "open" && asked.answer === undefined;
          const outcome =
            part.state === "completed"
              ? t("applied")
              : asked?.outcome === "declined" || part.state === "rejected"
                ? t("declined")
                : part.state === "failed"
                  ? t("failed")
                  : null;
          return (
            <Card key={key} variant="ai" size="xs" padding="drawing" data-testid="eve-proposal">
              <CardHeader>
                <div className="flex items-center gap-2">
                  <Badge variant="ai">
                    <Icon name="sparkles" />
                    {t("proposal")}
                  </Badge>
                  <CardTitle size="body">{proposal.summary}</CardTitle>
                </div>
              </CardHeader>
              <CardContent>
                <DescriptionList>
                  {rowsOf(proposal.command).map(([term, value]) => (
                    <DescriptionItem key={term} term={term}>
                      {value}
                    </DescriptionItem>
                  ))}
                </DescriptionList>
              </CardContent>
              <CardFooter>
                {outcome ? (
                  <Badge variant={part.state === "completed" ? "success" : "neutral"}>{outcome}</Badge>
                ) : asked ? (
                  <>
                    <Button variant="ghost" disabled={!waiting} onClick={() => answer(asked.interactionId, "deny")}>
                      {t("reject")}
                    </Button>
                    <Button
                      variant="outline"
                      disabled={!waiting}
                      onClick={() => {
                        answer(asked.interactionId, "deny");
                        composer.current?.focus();
                      }}
                    >
                      {t("edit")}
                    </Button>
                    <Button disabled={!waiting} onClick={() => answer(asked.interactionId, "approve")}>
                      {t("accept")}
                    </Button>
                    {waiting ? (
                      <Button variant="link" onClick={() => setShown(part.callId)}>
                        {t("effect")}
                      </Button>
                    ) : null}
                  </>
                ) : null}
              </CardFooter>
            </Card>
          );
        }),
      )}
      {agent.error ? (
        <p className="text-label text-destructive">
          {t(ClientError.is(agent.error) && agent.error.code === "budget" ? "budget" : "error")}
        </p>
      ) : null}
    </div>
  );
  const composerForm = (
    <form
      className="p-4"
      onSubmit={(event) => {
        event.preventDefault();
        send(text);
      }}
    >
      <InputGroup composer>
        <InputGroupTextarea
          ref={composer}
          variant="bare"
          rows={1}
          aria-label={configure ? tc("placeholder") : t("placeholder")}
          placeholder={configure ? tc("placeholder") : t("placeholder")}
          value={text}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey) {
              event.preventDefault();
              send(text);
            }
          }}
        />
        <InputGroupAddon align="block-end">
          {/* Files (F4.2) and voice are not built yet. */}
          <InputGroupButton size="icon-sm" aria-disabled aria-label={t("attach")} title={t("soon")}>
            <Icon name="paperclip" />
          </InputGroupButton>
          <InputGroupButton size="icon-sm" aria-disabled aria-label={t("voice")} title={t("soon")}>
            <Icon name="mic" />
          </InputGroupButton>
          <span className="flex-1" />
          <InputGroupButton type="submit" variant="default" size="icon-sm" aria-label={t("send")} disabled={busy}>
            <Icon name="send" />
          </InputGroupButton>
        </InputGroupAddon>
      </InputGroup>
    </form>
  );
  const dialog = (
    <>
      {waitingProposal && shown === waitingProposal.callId ? (
        <EveProposalDialog
          open
          onOpenChange={(open) => setShown(open ? shown : null)}
          productId={waitingProposal.proposal.productId}
          command={waitingProposal.proposal.command}
          asked={waitingProposal.asked}
          waiting
          onAnswer={(choice) => {
            const id = waitingProposal.interactionId;
            setShown(null);
            answer(id, choice === "apply" ? "approve" : "deny");
            if (choice === "edit") composer.current?.focus();
          }}
        />
      ) : null}
    </>
  );
  if (configure)
    return (
      <Sheet
        open
        onOpenChange={(open) => {
          if (!open) onClose();
        }}
      >
        <SheetContent side="right" layout="assistant" closeLabel={t("close")} initialFocus="content">
          <SheetHeader>
            <SheetTitle size="record">{tc("title")}</SheetTitle>
          </SheetHeader>
          <SheetBody>{body}</SheetBody>
          {composerForm}
        </SheetContent>
      </Sheet>
    );
  return (
    <aside
      aria-label={t("title")}
      className="flex w-110 shrink-0 flex-col border-s border-border bg-background max-md:hidden"
    >
      <header className="flex items-center gap-3 border-b border-border px-4 py-3">
        <MessageAvatar variant="ai">
          <Icon name="sparkles" />
        </MessageAvatar>
        <span className="grid min-w-0 flex-1 leading-tight">
          <span className="text-body font-semibold">{t("title")}</span>
          {topic ? (
            <small className="truncate text-caption text-muted-foreground">
              {t("topic", { code: topic.code, draft: topic.draft ?? "" })}
            </small>
          ) : null}
        </span>
        <Button variant="ghost" size="icon" aria-label={t("close")} onClick={onClose}>
          <Icon name="x" />
        </Button>
      </header>
      {body}
      {composerForm}
      {dialog}
    </aside>
  );
}

export type { EveTopic };
export { EveContext, EvePanel, useEve, useEveFrame, useEveTopic };
