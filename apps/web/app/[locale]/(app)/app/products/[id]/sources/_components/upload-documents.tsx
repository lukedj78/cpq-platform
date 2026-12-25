"use client";

import {
  Attachment,
  AttachmentContent,
  AttachmentDescription,
  AttachmentMedia,
  AttachmentTitle,
  AttachmentTrigger,
} from "@cpq-platform/ui/components/attachment";
import { Badge } from "@cpq-platform/ui/components/badge";
import { Button } from "@cpq-platform/ui/components/button";
import { Icon } from "@cpq-platform/ui/components/icon";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemTitle,
} from "@cpq-platform/ui/components/item";
import { ResponsiveDialog } from "@cpq-platform/ui/components/responsive-dialog";
import { upload } from "@vercel/blob/client";
import { useFormatter, useTranslations } from "next-intl";
import { type DragEvent, useRef, useState, useTransition } from "react";
import { useRouter } from "@/i18n/navigation";
import { recordDocumentAction } from "../actions";

/** What the browser does not always say about a file, by its extension. */
const BY_EXTENSION: Record<string, string> = {
  pdf: "application/pdf",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  xls: "application/vnd.ms-excel",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  doc: "application/msword",
  csv: "text/csv",
  md: "text/markdown",
  txt: "text/plain",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
};
const extensionOf = (name: string) => name.split(".").pop()?.toLowerCase() ?? "";
const typeOf = (file: File) => file.type || BY_EXTENSION[extensionOf(file.name)] || "";

/**
 * A PDF's pages from its page objects, as most PDFs write them; one that packs them into compressed streams says
 * nothing here (null), and its pages are known once it has been read.
 */
async function pdfPages(file: File): Promise<number | null> {
  if (typeOf(file) !== "application/pdf") return null;
  const text = new TextDecoder("latin1").decode(await file.arrayBuffer());
  const pages = text.match(/\/Type\s*\/Page(?![a-zA-Z])/g)?.length ?? 0;
  return pages > 0 ? pages : null;
}

type FileState = "ready" | "uploading" | "done" | "refused";
interface Picked {
  key: string;
  file: File;
  /** A PDF's pages, when its page objects can be counted without reading it (null otherwise). */
  pages?: number | null;
  state: FileState;
  /** Why it was refused, in the person's words. */
  problem?: string;
}

/**
 * Board F2: documents for a product, dropped or chosen, listed with their size, then sent to the private file store
 * one by one and recorded. A file of another type or over 50 MB is refused before it leaves the browser; the server
 * checks both again.
 */
export function UploadDocumentsDialog({
  open,
  productId,
  code,
  prefix,
  policy,
  onClose,
}: {
  open: boolean;
  productId: string;
  code: string;
  prefix: string;
  /** The service's rules (documentPolicy), checked here before a file leaves the browser. */
  policy: { contentTypes: readonly string[]; maxBytes: number };
  onClose: () => void;
}) {
  const t = useTranslations("Sources");
  const format = useFormatter();
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<Picked[]>([]);
  const [pending, start] = useTransition();

  const take = (list: FileList | null | undefined) => {
    if (!list) return;
    const added = [...list].map((file): Picked => {
      const type = typeOf(file);
      const key = `${file.name}-${file.size}-${file.lastModified}`;
      if (!policy.contentTypes.includes(type)) return { key, file, state: "refused", problem: t("problems.type") };
      if (file.size > policy.maxBytes) return { key, file, state: "refused", problem: t("problems.size") };
      return { key, file, state: "ready" };
    });
    setFiles((now) => [...now, ...added.filter((a) => !now.some((n) => n.key === a.key))]);
    for (const a of added)
      void pdfPages(a.file).then((pages) => setFiles((now) => now.map((f) => (f.key === a.key ? { ...f, pages } : f))));
  };
  const set = (key: string, state: FileState, problem?: string) =>
    setFiles((now) => now.map((f) => (f.key === key ? { ...f, state, problem } : f)));

  const send = () =>
    start(async () => {
      let failed = false;
      for (const f of files.filter((x) => x.state === "ready")) {
        set(f.key, "uploading");
        try {
          const blob = await upload(`${prefix}${crypto.randomUUID()}/${f.file.name}`, f.file, {
            access: "private",
            handleUploadUrl: "/api/documents/upload",
            contentType: typeOf(f.file),
            clientPayload: JSON.stringify({ name: f.file.name, contentType: typeOf(f.file), size: f.file.size }),
            multipart: f.file.size > 8 * 1024 * 1024,
          });
          const r = await recordDocumentAction(productId, { pathname: blob.pathname, name: f.file.name });
          if (r.ok) set(f.key, "done");
          else {
            failed = true;
            set(f.key, "refused", t(r.code === "no_store" ? "problems.store" : "problems.refused"));
          }
        } catch {
          failed = true;
          set(f.key, "refused", t("problems.failed"));
        }
      }
      router.refresh();
      if (!failed) close();
    });

  const close = () => {
    setFiles([]);
    onClose();
  };
  const drop = (e: DragEvent) => {
    e.preventDefault();
    if (!pending) take(e.dataTransfer.files);
  };
  const detail = (f: Picked) =>
    f.problem ??
    t(f.pages ? "detailPages" : "detail", {
      type: extensionOf(f.file.name).toUpperCase(),
      pages: f.pages ?? 0,
      size: format.number(f.file.size / (1024 * 1024), { maximumFractionDigits: 1 }),
    });

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={(next) => {
        if (!next && !pending) close();
      }}
      size="form-pair"
      media={<Icon name="upload" />}
      title={
        <>
          {t("dialogTitle")}
          <span className="max-md:hidden"> {t("dialogFor", { code })}</span>
        </>
      }
      closeLabel={t("close")}
      footer={
        <>
          <Button variant="outline" className="max-md:hidden" disabled={pending} onClick={close}>
            {t("cancel")}
          </Button>
          <Button disabled={pending || !files.some((f) => f.state === "ready")} onClick={send}>
            <Icon name="upload" />
            {t("send")}
          </Button>
        </>
      }
    >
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
          <AttachmentTitle>{t("drop")}</AttachmentTitle>
          <AttachmentDescription>{t("dropText")}</AttachmentDescription>
        </AttachmentContent>
        <Button variant="outline" size="sm" tabIndex={-1} disabled={pending} onClick={() => input.current?.click()}>
          {t("choose")}
        </Button>
      </Attachment>
      <input
        ref={input}
        type="file"
        hidden
        multiple
        accept={Object.keys(BY_EXTENSION)
          .map((e) => `.${e}`)
          .join(",")}
        onChange={(e) => {
          take(e.target.files);
          e.target.value = "";
        }}
      />
      {files.length ? (
        <ItemGroup>
          {files.map((f) => (
            <Item key={f.key} size="file">
              <ItemMedia>
                <Icon name="file-text" />
              </ItemMedia>
              <ItemContent>
                <ItemTitle size="code">{f.file.name}</ItemTitle>
                <ItemDescription size="caption">{detail(f)}</ItemDescription>
              </ItemContent>
              <ItemActions>
                <Badge variant={f.state === "refused" ? "destructive" : f.state === "done" ? "success" : "neutral"}>
                  {t(`states.${f.state}`)}
                </Badge>
              </ItemActions>
            </Item>
          ))}
        </ItemGroup>
      ) : null}
      <p className="m-0 text-caption text-muted-foreground">{t("note")}</p>
    </ResponsiveDialog>
  );
}
