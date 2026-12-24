"use client";

import type { DraftView, ModelFile } from "@cpq-platform/services";
import { Alert, AlertDescription, AlertTitle } from "@cpq-platform/ui/components/alert";
import {
  Attachment,
  AttachmentContent,
  AttachmentDescription,
  AttachmentMedia,
  AttachmentTitle,
  AttachmentTrigger,
} from "@cpq-platform/ui/components/attachment";
import { Button } from "@cpq-platform/ui/components/button";
import { Icon } from "@cpq-platform/ui/components/icon";
import { ResponsiveDialog } from "@cpq-platform/ui/components/responsive-dialog";
import {
  SegmentedControl,
  SegmentedControlIndicator,
  SegmentedControlItem,
} from "@cpq-platform/ui/components/segmented-control";
import { useIsMobile } from "@cpq-platform/ui/hooks/use-mobile";
import { useTranslations } from "next-intl";
import { type DragEvent, useRef, useState, useTransition } from "react";
import { useRouter } from "@/i18n/navigation";
import { jsonLine } from "@/lib/json-line";
import { importModelAction, readModelFileAction } from "../../actions";
import type { Refused } from "./use-refusal";

export type ModelFileView = "export" | "import";

/** What the server accepts in one request (next.config.ts). */
const MAX_FILE = 4 * 1024 * 1024;

type Picked = { name: string; content: unknown; holds: ModelFile | null };

/** Board D33: the product's model out to a JSON file, or in from one, as a new draft. */
export function ModelFileDialog({
  productId,
  code,
  draft,
  canEdit,
  view,
  onView,
}: {
  productId: string;
  code: string;
  draft: DraftView;
  canEdit: boolean;
  /** Which side is open; null: closed. */
  view: ModelFileView | null;
  onView: (view: ModelFileView | null) => void;
}) {
  const t = useTranslations("ModelFile");
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [picked, setPicked] = useState<Picked | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const touch = useIsMobile() ? "bar" : undefined;
  const side = canEdit ? (view ?? "import") : "export";
  // An import never covers work in progress: the draft must be as it was last published.
  const busy = draft.commandCount > 0 || draft.status !== "editing";
  const own = `${code.toLowerCase()}.model.json`;
  const holds = (x: ModelFile) => t("holds", { schema: x.schema, rules: x.rules, modules: x.modules });

  const refusal = (r: Refused, text?: string): string => {
    const d = (r.details ?? {}) as {
      issues?: { path: (string | number)[]; expected: string | null }[];
      schema?: number;
      open?: number;
      same?: boolean;
    };
    if (d.schema !== undefined) return t("errors.schema", { version: d.schema });
    if (d.open !== undefined) return t("busy", { number: d.open });
    if (d.same) return t("errors.same");
    const issue = d.issues?.[0];
    if (!issue || text === undefined) return t("errors.other");
    const line = jsonLine(text, issue.path);
    const field = String(issue.path.findLast((x) => typeof x === "string") ?? "model");
    const type = (["string", "number", "int", "boolean", "array", "object"] as const).find((x) => x === issue.expected);
    return type ? t(`errors.type.${type}`, { line, field }) : t("errors.value", { line, field });
  };

  const take = (file: File | undefined) => {
    if (!file) return;
    setProblem(null);
    setPicked(null);
    start(async () => {
      if (file.size > MAX_FILE) return setProblem(t("errors.large"));
      const text = await file.text();
      let content: unknown;
      try {
        content = JSON.parse(text);
      } catch {
        return setProblem(t("errors.json", { file: file.name }));
      }
      const r = await readModelFileAction(content);
      setPicked({ name: file.name, content, holds: r.ok ? r.data : null });
      if (!r.ok) setProblem(refusal(r, text));
    });
  };

  const create = () => {
    if (!picked) return;
    setProblem(null);
    start(async () => {
      const r = await importModelAction(productId, picked.content);
      if (!r.ok) return setProblem(refusal(r));
      router.push(`/app/products/${productId}/editor`);
    });
  };

  const download = () => {
    const url = URL.createObjectURL(
      new Blob([`${JSON.stringify(draft.document, null, 2)}\n`], { type: "application/json" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = own;
    a.click();
    URL.revokeObjectURL(url);
    onView(null);
  };

  const drop = (e: DragEvent) => {
    e.preventDefault();
    if (!pending) take(e.dataTransfer.files[0]);
  };

  return (
    <ResponsiveDialog
      open={view !== null}
      onOpenChange={(open) => {
        if (!open) onView(null);
      }}
      size="form-narrow"
      media={<Icon name={side === "import" ? "upload" : "download"} />}
      title={t(`title.${side}`)}
      closeLabel={t("close")}
      footer={
        <>
          <Button variant="outline" className="max-md:hidden" onClick={() => onView(null)}>
            {t("cancel")}
          </Button>
          {side === "import" ? (
            <Button size={touch} disabled={pending || busy || !picked?.holds} onClick={create}>
              {t("create")}
            </Button>
          ) : (
            <Button size={touch} onClick={download}>
              {t("download")}
            </Button>
          )}
        </>
      }
    >
      {canEdit ? (
        <SegmentedControl<ModelFileView>
          aria-label={t("views")}
          value={side}
          onValueChange={(next) => {
            if (next) onView(next);
          }}
          className="-mb-px w-full"
        >
          <SegmentedControlIndicator />
          <SegmentedControlItem value="export" className="flex-none">
            {t("export")}
          </SegmentedControlItem>
          <SegmentedControlItem value="import" className="flex-none">
            {t("import")}
          </SegmentedControlItem>
        </SegmentedControl>
      ) : null}
      {side === "import" ? (
        <>
          <Attachment
            variant="drop"
            state={pending ? "processing" : "idle"}
            onDragOver={(e) => e.preventDefault()}
            onDrop={drop}
          >
            <AttachmentTrigger aria-label={t("choose")} disabled={pending} onClick={() => input.current?.click()} />
            <AttachmentMedia>
              <Icon name="upload" />
            </AttachmentMedia>
            <AttachmentContent>
              <AttachmentTitle>{picked?.name ?? t("drop")}</AttachmentTitle>
              <AttachmentDescription>{picked?.holds ? holds(picked.holds) : t("dropText")}</AttachmentDescription>
            </AttachmentContent>
          </Attachment>
          <input
            ref={input}
            type="file"
            hidden
            accept=".json,application/json"
            onChange={(e) => {
              take(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
        </>
      ) : (
        <Attachment variant="drop">
          <AttachmentMedia>
            <Icon name="file" />
          </AttachmentMedia>
          <AttachmentContent>
            <AttachmentTitle>{own}</AttachmentTitle>
            <AttachmentDescription>
              {holds({
                schema: draft.document.model.schemaVersion,
                rules: draft.document.model.rules.length,
                modules: draft.document.model.modules.length,
              })}
            </AttachmentDescription>
          </AttachmentContent>
        </Attachment>
      )}
      {side === "import" && (problem || busy) ? (
        <Alert inset variant={problem ? "destructive" : "warning"} appearance="soft">
          <Icon name="triangle-alert" />
          <AlertTitle>{t(problem ? "refused" : "busyTitle")}</AlertTitle>
          <AlertDescription>{problem ?? t("busy", { number: draft.number })}</AlertDescription>
        </Alert>
      ) : (
        <Alert inset appearance="accent">
          <Icon name="info" />
          <AlertTitle>{t(`note.${side}`)}</AlertTitle>
          <AlertDescription>{t(`noteText.${side}`)}</AlertDescription>
        </Alert>
      )}
    </ResponsiveDialog>
  );
}
