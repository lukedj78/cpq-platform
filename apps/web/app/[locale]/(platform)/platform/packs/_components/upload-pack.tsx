"use client";

import { Alert, AlertDescription, AlertTitle } from "@cpq-platform/ui/components/alert";
import {
  Attachment,
  AttachmentAction,
  AttachmentActions,
  AttachmentContent,
  AttachmentDescription,
  AttachmentMedia,
  AttachmentTitle,
  AttachmentTrigger,
} from "@cpq-platform/ui/components/attachment";
import { Button } from "@cpq-platform/ui/components/button";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@cpq-platform/ui/components/field";
import { Icon } from "@cpq-platform/ui/components/icon";
import { NativeSelect, NativeSelectOption } from "@cpq-platform/ui/components/native-select";
import { ResponsiveDialog } from "@cpq-platform/ui/components/responsive-dialog";
import { unzipSync, zipSync } from "fflate";
import { useFormatter, useTranslations } from "next-intl";
import { type DragEvent, useRef, useState } from "react";
import { useRouter } from "@/i18n/navigation";
import { type UploadRefusal, type UploadResult, uploadPackAction } from "../actions";

/** What the server accepts in one request (next.config.ts): the archive is compressed to fit. */
const MAX_REQUEST = 4 * 1024 * 1024;
const MAX_FILES = 64;

interface Picked {
  /** The .zip's or the folder's name, as the operator chose it. */
  name: string;
  size: number;
  files: Record<string, Uint8Array>;
}

interface Manifest {
  id: string;
  name: string;
  version: number;
}

const junk = (name: string) =>
  name.endsWith("/") || name.startsWith("__MACOSX/") || name.split("/").some((p) => p.startsWith("."));

/** biciclette/pack.json → pack.json, when every file sits in the same folder. */
function stripFolder(files: Record<string, Uint8Array>): Record<string, Uint8Array> {
  const names = Object.keys(files);
  const top = names[0]?.split("/")[0];
  if (!top || names.length === 0 || !names.every((n) => n.startsWith(`${top}/`))) return files;
  return Object.fromEntries(names.map((n) => [n.slice(top.length + 1), files[n] as Uint8Array]));
}

/** pack.json's id, name and version, for the dialog's "Pacchetto" line; the server reads it again. */
function readManifest(files: Record<string, Uint8Array>): Manifest | null {
  const raw = files["pack.json"];
  if (!raw) return null;
  try {
    const m = JSON.parse(new TextDecoder().decode(raw)) as Partial<Manifest>;
    if (typeof m.id !== "string" || typeof m.version !== "number") return null;
    return { id: m.id, name: typeof m.name === "string" ? m.name : m.id, version: m.version };
  } catch {
    return null;
  }
}

async function readEntry(entry: FileSystemEntry, out: Record<string, Uint8Array>, base = ""): Promise<void> {
  if (entry.isFile) {
    const file = await new Promise<File>((ok, ko) => (entry as FileSystemFileEntry).file(ok, ko));
    out[base + entry.name] = new Uint8Array(await file.arrayBuffer());
    return;
  }
  const reader = (entry as FileSystemDirectoryEntry).createReader();
  // readEntries answers in batches until an empty one.
  for (;;) {
    const batch = await new Promise<FileSystemEntry[]>((ok, ko) => reader.readEntries(ok, ko));
    if (batch.length === 0) break;
    for (const child of batch) await readEntry(child, out, `${base}${entry.name}/`);
  }
}

/** A .zip, a dropped folder or loose JSON files, as one map of files. */
async function pick(list: File[], entries: FileSystemEntry[] = []): Promise<Picked | UploadRefusal> {
  const files: Record<string, Uint8Array> = {};
  let name = "";
  const zip = list.length === 1 && list[0]?.name.toLowerCase().endsWith(".zip") ? list[0] : null;
  if (zip) {
    name = zip.name;
    try {
      Object.assign(files, unzipSync(new Uint8Array(await zip.arrayBuffer()), { filter: (f) => !junk(f.name) }));
    } catch {
      return "not_zip";
    }
  } else if (entries.some((e) => e.isDirectory)) {
    for (const e of entries) await readEntry(e, files);
    name = entries.find((e) => e.isDirectory)?.name ?? "";
  } else {
    for (const f of list) files[f.name] = new Uint8Array(await f.arrayBuffer());
    name = list.length === 1 ? (list[0]?.name ?? "") : "";
  }
  for (const n of Object.keys(files)) if (junk(n)) delete files[n];
  const clean = stripFolder(files);
  const count = Object.keys(clean).length;
  if (count === 0) return "empty";
  if (count > MAX_FILES) return "too_many";
  const size = Object.values(clean).reduce((s, b) => s + b.byteLength, 0);
  if (size > 5 * 1024 * 1024) return "too_large";
  return { name, size, files: clean };
}

export interface PackRef {
  id: string;
  name: string;
  /** The latest version, and whether it is still a draft (uploading it again replaces it). */
  version: number;
  draft: boolean;
}

/** Wireframe P27: upload a pack (a .zip, a folder or its JSON files); it lands as a draft with its report. */
export function UploadPackButton({
  packs,
  size,
  variant,
  label,
}: {
  packs: PackRef[];
  size?: "bar";
  variant?: "outline";
  /** In place of "Carica pacchetto": P28's "Carica la correzione". */
  label?: string;
}) {
  const t = useTranslations("PlatformPacks");
  const format = useFormatter();
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState<Picked | null>(null);
  const [refusal, setRefusal] = useState<{ reason: UploadRefusal; file?: string } | null>(null);
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<Extract<UploadResult, { ok: true }> | null>(null);

  const manifest = picked ? readManifest(picked.files) : null;
  const known = manifest ? packs.find((p) => p.id === manifest.id) : undefined;
  const productFiles = picked ? Object.keys(picked.files).filter((n) => n !== "pack.json").length : 0;

  function reset() {
    setPicked(null);
    setRefusal(null);
    setResult(null);
    if (input.current) input.current.value = "";
  }

  async function take(list: File[], entries?: FileSystemEntry[]) {
    reset();
    const r = await pick(list, entries);
    if (typeof r === "string") return setRefusal({ reason: r });
    setPicked(r);
    if (!readManifest(r.files)) setRefusal({ reason: "not_pack" });
  }

  async function submit() {
    if (!picked) return;
    setPending(true);
    setRefusal(null);
    try {
      const zipped = zipSync(picked.files, { level: 6 });
      if (zipped.byteLength > MAX_REQUEST) return setRefusal({ reason: "too_large" });
      const form = new FormData();
      form.append("archive", new Blob([zipped as BlobPart], { type: "application/zip" }), "pack.zip");
      const r = await uploadPackAction(form);
      if (!r.ok) return setRefusal({ reason: r.reason, file: r.file });
      setResult(r);
      // Board P28: the operator lands on the report, whatever it says.
      setOpen(false);
      router.push(`/platform/packs/${r.packId}/versions/${r.version}`);
    } catch {
      setRefusal({ reason: "generic" });
    } finally {
      setPending(false);
    }
  }

  function onDrop(e: DragEvent) {
    e.preventDefault();
    if (pending) return;
    const entries = [...e.dataTransfer.items]
      .map((i) => i.webkitGetAsEntry?.())
      .filter((x): x is FileSystemEntry => Boolean(x));
    void take([...e.dataTransfer.files], entries);
  }

  const kb = (n: number) => format.number(Math.max(1, Math.round(n / 1024)), { style: "unit", unit: "kilobyte" });
  const title = pending
    ? manifest
      ? t("dialog.running", { name: `${manifest.name} v${manifest.version}` })
      : t("dialog.runningUnknown")
    : t("dialog.title");

  const footer =
    pending || result ? (
      <Button variant="outline" onClick={() => setOpen(false)}>
        {t("dialog.close")}
      </Button>
    ) : (
      <>
        <Button variant="outline" onClick={() => setOpen(false)}>
          {t("dialog.cancel")}
        </Button>
        <Button disabled={!manifest} onClick={() => void submit()}>
          <Icon name="upload" />
          {t("dialog.submit")}
        </Button>
      </>
    );

  return (
    <>
      <Button
        size={size}
        variant={variant}
        onClick={() => {
          reset();
          setOpen(true);
        }}
      >
        <Icon name="upload" />
        {label ?? t("upload")}
      </Button>
      <input
        ref={input}
        type="file"
        hidden
        multiple
        accept=".zip,.json,application/zip,application/json"
        onChange={(e) => void take([...(e.target.files ?? [])])}
      />
      <ResponsiveDialog open={open} onOpenChange={setOpen} title={title} footer={footer}>
        <div className="pb-4">
          <FieldGroup>
            {refusal ? (
              <Alert inset variant="destructive">
                <AlertTitle>
                  {refusal.reason === "not_pack" ? t("dialog.errorTitle") : t("dialog.errorTitleGeneric")}
                </AlertTitle>
                <AlertDescription>
                  {t(`dialog.errors.${refusal.reason}`, { file: refusal.file ?? "" })}
                </AlertDescription>
              </Alert>
            ) : null}
            {result ? (
              <Alert inset variant={result.errors ? "destructive" : "success"}>
                <AlertDescription>
                  {t("dialog.done", {
                    name: result.name,
                    version: result.version,
                    errors: result.errors,
                    warnings: result.warnings,
                  })}
                </AlertDescription>
              </Alert>
            ) : null}
            {picked ? (
              <Attachment className="w-full" state={pending ? "processing" : "done"}>
                <AttachmentMedia>
                  <Icon name="file" />
                </AttachmentMedia>
                <AttachmentContent>
                  <AttachmentTitle>{picked.name || manifest?.id || "pack"}</AttachmentTitle>
                  <AttachmentDescription>
                    {manifest
                      ? t("dialog.fileDetail", { size: kb(picked.size), count: productFiles })
                      : t("dialog.fileDetailNoManifest", {
                          size: kb(picked.size),
                          count: Object.keys(picked.files).length,
                        })}
                  </AttachmentDescription>
                </AttachmentContent>
                {pending || result ? null : (
                  <AttachmentActions>
                    <AttachmentAction aria-label={t("dialog.remove", { name: picked.name })} onClick={reset}>
                      <Icon name="x" />
                    </AttachmentAction>
                  </AttachmentActions>
                )}
              </Attachment>
            ) : (
              <Attachment className="w-full" state="idle" onDragOver={(e) => e.preventDefault()} onDrop={onDrop}>
                <AttachmentTrigger aria-label={t("dialog.choose")} onClick={() => input.current?.click()} />
                <AttachmentMedia>
                  <Icon name="upload" />
                </AttachmentMedia>
                <AttachmentContent>
                  <AttachmentTitle>{t("dialog.drop")}</AttachmentTitle>
                  <AttachmentDescription className="whitespace-normal">{t("dialog.dropHelp")}</AttachmentDescription>
                </AttachmentContent>
              </Attachment>
            )}
            {pending ? (
              <FieldDescription>{t("dialog.runningNote")}</FieldDescription>
            ) : result ? null : (
              <>
                <Field>
                  <FieldLabel htmlFor="pack-target">{t("dialog.pack")}</FieldLabel>
                  <NativeSelect
                    id="pack-target"
                    className="w-full"
                    disabled={!manifest}
                    value={manifest?.id ?? ""}
                    onChange={() => {}}
                  >
                    <NativeSelectOption value={manifest?.id ?? ""}>
                      {!manifest
                        ? t("dialog.packUnknown")
                        : known && known.draft && known.version === manifest.version
                          ? t("dialog.packReplace", { name: known.name, version: manifest.version })
                          : known
                            ? t("dialog.packNext", { name: known.name, version: manifest.version })
                            : t("dialog.packNew", { id: manifest.id })}
                    </NativeSelectOption>
                  </NativeSelect>
                  <FieldDescription size="hint">{t("dialog.packHelp")}</FieldDescription>
                </Field>
                <FieldDescription>{t("dialog.draftNote")}</FieldDescription>
              </>
            )}
          </FieldGroup>
        </div>
      </ResponsiveDialog>
    </>
  );
}
