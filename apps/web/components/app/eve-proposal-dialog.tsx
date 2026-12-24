"use client";

import type { CommandEffect, CommandPreview } from "@cpq-platform/services";
import { Badge } from "@cpq-platform/ui/components/badge";
import { Button } from "@cpq-platform/ui/components/button";
import { CodeBlock, CodeBlockContent, CodeBlockLine } from "@cpq-platform/ui/components/code-block";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogMedia,
  DialogTitle,
} from "@cpq-platform/ui/components/dialog";
import { Icon } from "@cpq-platform/ui/components/icon";
import { Stat, StatDescription, StatLabel, StatValue } from "@cpq-platform/ui/components/stat";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { previewCommandAction } from "@/app/[locale]/(app)/app/products/actions";

/**
 * Board F5: a change eve proposes, before it reaches the draft (F4.12.2). What the person asked, what the change does
 * element by element, the test cases and the saved configurations it touches, all worked out by the engine on the
 * draft as it would be (ADR 0002: eve proposes, the engine decides, a person accepts). Nothing is saved until the
 * person applies it; closing the window leaves the proposal waiting in eve's panel.
 */
export function EveProposalDialog({
  open,
  onOpenChange,
  productId,
  command,
  asked,
  waiting,
  onAnswer,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  productId: string;
  command: Record<string, unknown>;
  /** What the person asked for, in their words. */
  asked: string | null;
  waiting: boolean;
  onAnswer: (answer: "reject" | "edit" | "apply") => void;
}) {
  const t = useTranslations("EveProposal");
  const [preview, setPreview] = useState<CommandPreview | null>(null);
  const key = JSON.stringify(command);

  useEffect(() => {
    if (!open) return;
    let live = true;
    setPreview(null);
    void previewCommandAction(productId, JSON.parse(key)).then((r) => {
      if (live) setPreview(r.ok ? r.data : { accepted: false, code: r.code, reason: r.message });
    });
    return () => {
      live = false;
    };
  }, [open, productId, key]);

  const effect: CommandEffect | null = preview?.accepted ? preview.effect : null;
  const count = effect?.changes.length ?? 1;
  const lineOf = (c: CommandEffect["changes"][number]) =>
    `${c.change === "added" ? "+" : c.change === "removed" ? "−" : "~"} ${t(`kind.${c.kind}`)} ${c.id}: ${t(
      `change.${c.change}`,
    )}${c.fields?.length ? ` (${c.fields.join(", ")})` : ""}`;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="form-pair" dock="sheet" closeLabel={t("close")} data-testid="eve-proposal-dialog">
        <DialogHeader>
          <DialogMedia variant="ai">
            <Icon name="sparkles" />
          </DialogMedia>
          <DialogTitle>{t("title", { count })}</DialogTitle>
        </DialogHeader>
        {asked ? <DialogDescription>{t("asked", { asked })}</DialogDescription> : null}
        {preview && !preview.accepted ? (
          <p className="text-label text-destructive">{t("refused", { reason: preview.reason })}</p>
        ) : null}
        {effect ? (
          <>
            <CodeBlock variant="muted" tone="text">
              <CodeBlockContent wrap>
                {effect.changes.map((c) => (
                  <CodeBlockLine key={`${c.kind}:${c.id}`} variant={c.change === "modified" ? "default" : c.change}>
                    {lineOf(c)}
                  </CodeBlockLine>
                ))}
              </CodeBlockContent>
            </CodeBlock>
            <div className="grid grid-cols-2 gap-4 max-sm:grid-cols-1">
              <Stat size="card" appearance="outline">
                <StatLabel>{t("configurations")}</StatLabel>
                <StatValue>{effect.configurations.tried ? effect.configurations.touched : "—"}</StatValue>
                <StatDescription>
                  {!effect.configurations.tried
                    ? t("configurationsUntried")
                    : effect.configurations.touched === 0
                      ? t("configurationsNone", { checked: effect.configurations.checked })
                      : effect.configurations.invalid > 0
                        ? t("configurationsInvalid", { count: effect.configurations.invalid })
                        : effect.configurations.warned > 0
                          ? t("configurationsWarned")
                          : t("configurationsChanged")}
                </StatDescription>
              </Stat>
              <Stat size="card" appearance="outline">
                <StatLabel>{t("tests")}</StatLabel>
                <StatValue>
                  {effect.tests.passed}/{effect.tests.total}
                </StatValue>
                <StatDescription>
                  {effect.tests.failing.length
                    ? t("testsFailing", { count: effect.tests.failing.length })
                    : t("testsNone")}
                </StatDescription>
              </Stat>
            </div>
            <div className="flex flex-col items-start gap-1.5">
              <p className="text-caption text-muted-foreground">{t("commands", { commands: String(command.type) })}</p>
              <Badge variant={preview?.accepted && preview.publishable ? "success" : "warning"}>
                <Icon name={preview?.accepted && preview.publishable ? "check" : "triangle-alert"} />
                {preview?.accepted && preview.publishable
                  ? t("valid")
                  : t("notPublishable", {
                      count: preview?.accepted ? preview.diagnostics.filter((d) => d.level === "error").length : 0,
                    })}
              </Badge>
            </div>
          </>
        ) : null}
        <DialogFooter>
          <Button variant="outline" disabled={!waiting} onClick={() => onAnswer("reject")}>
            {t("reject")}
          </Button>
          <Button variant="outline" disabled={!waiting} onClick={() => onAnswer("edit")}>
            {t("edit")}
          </Button>
          <Button disabled={!waiting || !preview?.accepted} onClick={() => onAnswer("apply")}>
            {t("apply")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
