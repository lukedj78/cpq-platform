"use client";

import type { EveQuestion } from "@cpq-platform/services";
import { Button } from "@cpq-platform/ui/components/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@cpq-platform/ui/components/card";
import { Textarea } from "@cpq-platform/ui/components/textarea";
import { useTranslations } from "next-intl";
import { useState } from "react";

/** Board F4: a question eve could not answer from the documents. One of its likely answers, or the person's words. */
export function EveQuestionCard({
  question,
  disabled,
  onAnswer,
  onDismiss,
}: {
  question: EveQuestion;
  disabled: boolean;
  onAnswer: (answer: string) => void;
  onDismiss: () => void;
}) {
  const t = useTranslations("EveQuestions");
  const [writing, setWriting] = useState(question.options.length === 0);
  const [words, setWords] = useState("");
  return (
    <Card size="xs" padding="drawing" gap="xs" data-testid="eve-question">
      <CardHeader>
        <CardTitle size="body">{question.question}</CardTitle>
        {question.context ? <CardDescription>{question.context}</CardDescription> : null}
      </CardHeader>
      <CardContent>
        {question.options.length > 0 ? (
          <span className="flex flex-wrap gap-1.5">
            {question.options.map((o) => (
              <Button key={o} variant="outline" disabled={disabled} onClick={() => onAnswer(o)}>
                {o}
              </Button>
            ))}
          </span>
        ) : null}
        {writing ? (
          <form
            className="flex flex-col items-start gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              if (words.trim()) onAnswer(words.trim());
            }}
          >
            <Textarea
              rows={2}
              maxLength={2000}
              aria-label={t("answerTo", { question: question.question })}
              value={words}
              onChange={(event) => setWords(event.target.value)}
            />
            <Button type="submit" disabled={disabled || !words.trim()}>
              {t("answer")}
            </Button>
          </form>
        ) : null}
        <span className="flex gap-3">
          {writing ? null : (
            <Button variant="link" onClick={() => setWriting(true)}>
              {t("inWords")}
            </Button>
          )}
          <Button variant="link-muted" disabled={disabled} onClick={onDismiss}>
            {t("dismiss")}
          </Button>
        </span>
      </CardContent>
    </Card>
  );
}
