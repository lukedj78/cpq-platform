"use client";

import type { EveQuestion, InterviewTopic } from "@cpq-platform/services";
import { Badge } from "@cpq-platform/ui/components/badge";
import { Bubble, BubbleContent } from "@cpq-platform/ui/components/bubble";
import { Button } from "@cpq-platform/ui/components/button";
import { buttonClass } from "@cpq-platform/ui/components/button-variants";
import { Card, CardContent, CardHeader, CardTitle } from "@cpq-platform/ui/components/card";
import { Checkbox } from "@cpq-platform/ui/components/checkbox";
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
import { PageHeader } from "@cpq-platform/ui/components/page-header";
import { ClientError } from "eve/client/errors";
import { useEveAgent } from "eve/react";
import { useTranslations } from "next-intl";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { FramePage } from "@/components/app/app-frame";
import { useEve } from "@/components/app/eve-panel";
import { answerQuestionAction, dismissQuestionAction } from "@/components/app/eve-question-actions";
import { Link, useRouter } from "@/i18n/navigation";

function EveSays({ children }: { children: ReactNode }) {
  return (
    <Message>
      <MessageAvatar variant="ai">
        <Icon name="sparkles" />
      </MessageAvatar>
      <MessageContent>
        <Bubble variant="ghost">
          <BubbleContent>{children}</BubbleContent>
        </Bubble>
      </MessageContent>
    </Message>
  );
}

function PersonSays({ children }: { children: ReactNode }) {
  return (
    <Message align="end">
      <MessageContent>
        <Bubble variant="muted" align="end">
          <BubbleContent>{children}</BubbleContent>
        </Bubble>
      </MessageContent>
    </Message>
  );
}

export function InterviewView({
  productId,
  code,
  questions,
  topics,
  draft,
  canAnswer,
}: {
  productId: string;
  code: string;
  /** The interview so far: each question with its answer, in the order asked. */
  questions: EveQuestion[];
  topics: { topic: InterviewTopic; answered: number; covered: boolean }[];
  /** The draft with every proposal in it, as the engine sees it. */
  draft: { modules: number; attributes: number; rules: number; valid: boolean; waiting: number };
  canAnswer: boolean;
}) {
  const t = useTranslations("Interview");
  const router = useRouter();
  const eve = useEve();
  // A conversation of its own: what was said is in the questions, so a new one goes on from there.
  const agent = useEveAgent({ onFinish: () => router.refresh() });
  const busy = agent.status !== "idle";
  const [text, setText] = useState("");
  const [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  const open = questions.find((q) => q.status === "open");
  const active = eve.available && canAnswer;

  // eve's own words matter only when she asks nothing: she is done, or something went wrong.
  const last = agent.messages.at(-1);
  const said =
    !open && last?.role === "assistant"
      ? last.parts
          .flatMap((p) => (p.type === "text" ? [p.text] : []))
          .join("\n")
          .trim()
      : "";

  // biome-ignore lint/correctness/useExhaustiveDependencies: each new line comes into view
  useEffect(() => {
    end.current?.scrollIntoView({ block: "nearest" });
  }, [questions.length, open?.id, said, busy]);

  const tell = (message: string, questionId?: string) =>
    void agent.send(message, {
      clientContext: { page: "interview", productId, product: code, ...(questionId ? { questionId } : {}) },
    });
  /** The answer is saved as the person wrote it, then eve goes on: she reads it, she never reports it. */
  const settle = async (q: EveQuestion, answer: string | null) => {
    setSaving(true);
    const r = await (answer === null ? dismissQuestionAction(q.id) : answerQuestionAction(q.id, answer));
    setSaving(false);
    setFailed(!r.ok);
    router.refresh();
    if (!r.ok) return;
    setText("");
    tell(answer ?? t("skipMessage"), q.id);
  };
  const submit = () => {
    const words = text.trim();
    if (!words || busy || saving) return;
    if (open) return void settle(open, words);
    setText("");
    tell(words);
  };

  const composer = (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      <InputGroup composer>
        <InputGroupTextarea
          variant="bare"
          rows={1}
          maxLength={2000}
          aria-label={t("placeholder")}
          placeholder={t("placeholder")}
          value={text}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey) {
              event.preventDefault();
              submit();
            }
          }}
        />
        <InputGroupAddon align="block-end">
          {/* Voice comes with F4.13 (R2). */}
          <InputGroupButton size="icon-sm" aria-disabled aria-label={t("voice")} title={t("soon")}>
            <Icon name="mic" />
          </InputGroupButton>
          <span className="flex-1" />
          <InputGroupButton
            type="submit"
            variant="default"
            size="icon-sm"
            aria-label={t("send")}
            disabled={busy || saving}
          >
            <Icon name="send" />
          </InputGroupButton>
        </InputGroupAddon>
      </InputGroup>
    </form>
  );

  const at = topics.findIndex(({ topic }) => topic === questions.at(-1)?.topic);
  const started = questions.length > 0 || agent.messages.length > 0;
  return (
    <>
      <FramePage
        crumb={[{ label: code, href: `/app/products/${productId}` }, t("crumb")]}
        title={t("title", { code })}
        detail={at < 0 ? undefined : t("progress", { number: at + 1, count: topics.length })}
        back={`/app/products/${productId}`}
      />
      <main className="flex min-h-0 flex-1 gap-6 px-10 py-8 max-md:flex-col max-md:gap-3.5 max-md:p-4">
        <div className="flex min-w-0 max-w-190 flex-1 flex-col gap-4">
          <PageHeader
            className="max-md:hidden"
            title={t("title", { code })}
            actions={
              started ? (
                <Link href={`/app/products/${productId}`} className={buttonClass({ variant: "outline" })}>
                  <Icon name="pause" />
                  {t("pause")}
                </Link>
              ) : null
            }
          />
          {started ? (
            <div className="flex flex-1 flex-col gap-4 md:min-h-0 md:overflow-y-auto" data-testid="interview">
              {questions.map((q) => (
                <div key={q.id} className="flex flex-col gap-4">
                  <EveSays>{q.context ? `${q.context} ${q.question}` : q.question}</EveSays>
                  {q.status === "open" ? null : <PersonSays>{q.answer ?? t("skipped")}</PersonSays>}
                </div>
              ))}
              {open && active ? (
                <span className="flex flex-wrap gap-1.5 ps-10">
                  {open.options.map((o) => (
                    <Button key={o} variant="outline" disabled={busy || saving} onClick={() => void settle(open, o)}>
                      {o}
                    </Button>
                  ))}
                  <Button variant="ghost" disabled={busy || saving} onClick={() => void settle(open, null)}>
                    {t("dismiss")}
                  </Button>
                </span>
              ) : null}
              {said ? <EveSays>{said}</EveSays> : null}
              {busy && !open ? <EveSays>{t("thinking")}</EveSays> : null}
              {failed ? <p className="text-label text-destructive">{t("failed")}</p> : null}
              {agent.error ? (
                <p className="text-label text-destructive">
                  {t(ClientError.is(agent.error) && agent.error.code === "budget" ? "budget" : "error")}
                </p>
              ) : null}
              {!open && !busy && active && (agent.messages.length === 0 || agent.error) ? (
                <Button variant="ai" onClick={() => tell(t("resumeMessage", { code }))} className="self-start">
                  <Icon name="sparkles" />
                  {t("resume")}
                </Button>
              ) : null}
              <div ref={end} />
            </div>
          ) : (
            <Empty>
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <Icon name="sparkles" />
                </EmptyMedia>
                <EmptyTitle>{t("introTitle")}</EmptyTitle>
                <EmptyDescription>{t(active ? "introText" : "noEve")}</EmptyDescription>
              </EmptyHeader>
              {active ? (
                <Button variant="ai" onClick={() => tell(t("startMessage", { code }))}>
                  <Icon name="sparkles" />
                  {t("start")}
                </Button>
              ) : null}
            </Empty>
          )}
          {started && active ? composer : null}
        </div>
        <div className="flex w-85 shrink-0 flex-col gap-4 max-md:hidden">
          <Card size="sm">
            <CardHeader>
              <CardTitle>{t("topics")}</CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="flex flex-col gap-5">
                {topics.map(({ topic, answered, covered }) => {
                  const name = t(`topic.${topic}`);
                  return (
                    <li key={topic} className="flex items-center gap-2.5 text-label">
                      <Checkbox
                        shape="circle"
                        checked={covered}
                        readOnly
                        aria-label={covered ? t("covered", { topic: name }) : name}
                      />
                      <span className="flex-1">{name}</span>
                      <span className="font-mono text-caption text-muted-foreground">{answered}</span>
                    </li>
                  );
                })}
              </ul>
            </CardContent>
          </Card>
          <Card size="sm">
            <CardHeader>
              <CardTitle>{t("draft")}</CardTitle>
            </CardHeader>
            <CardContent>
              <DescriptionList>
                <DescriptionItem term={t("modules")}>{draft.modules}</DescriptionItem>
                <DescriptionItem term={t("attributes")}>{draft.attributes}</DescriptionItem>
                <DescriptionItem term={t("rules")}>{draft.rules}</DescriptionItem>
                <DescriptionItem term={t("waiting")}>{draft.waiting}</DescriptionItem>
              </DescriptionList>
              <span className="flex flex-wrap items-center justify-between gap-2 pt-3">
                <Badge variant={draft.valid ? "success" : "neutral"}>
                  {draft.valid ? <Icon name="check" /> : null}
                  {t(draft.valid ? "valid" : "invalid")}
                </Badge>
                {draft.waiting > 0 ? (
                  <Link href={`/app/products/${productId}/ai-review`} className={buttonClass({ variant: "outline" })}>
                    {t("review")}
                  </Link>
                ) : null}
              </span>
            </CardContent>
          </Card>
        </div>
      </main>
    </>
  );
}
