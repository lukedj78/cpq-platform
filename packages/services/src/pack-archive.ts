/**
 * Board P27: what the console sends is always a .zip (a folder or loose files are zipped in the
 * browser, so the request stays small). Here it becomes the name → text map validatePack reads.
 *
 * Nothing in the archive is trusted: the sizes are capped before anything is inflated, entries
 * outside the pack (macOS metadata, hidden files, folders) are dropped, and a file that is not
 * UTF-8 text is refused here, before the validator.
 */
import { PACK_LIMITS } from "@cpq-platform/engine";
import { type Unzipped, unzipSync } from "fflate";
import { ServiceError } from "./context.ts";

/** More files than any pack needs: pack.json plus a model and a price file for 20 products. */
export const PACK_ARCHIVE_MAX_FILES = 64;

const skipped = (name: string) =>
  name.endsWith("/") || name.startsWith("__MACOSX/") || name.split("/").some((part) => part.startsWith("."));

export function readPackArchive(bytes: Uint8Array): Record<string, string> {
  if (bytes.byteLength > PACK_LIMITS.totalBytes)
    throw new ServiceError("invalid", "the archive is larger than 5 MB", { code: "too_large" });
  let total = 0;
  let entries = 0;
  let raw: Unzipped;
  try {
    raw = unzipSync(bytes, {
      filter: (f) => {
        if (skipped(f.name)) return false;
        entries += 1;
        total += f.originalSize;
        // Refused on the sizes the archive declares, before a byte is inflated.
        if (entries > PACK_ARCHIVE_MAX_FILES) throw new ServiceError("invalid", "too many files", { code: "too_many" });
        if (total > PACK_LIMITS.totalBytes)
          throw new ServiceError("invalid", "the pack is larger than 5 MB", { code: "too_large" });
        return true;
      },
    });
  } catch (e) {
    if (e instanceof ServiceError) throw e;
    throw new ServiceError("invalid", "the file is not a .zip archive", { code: "not_zip" });
  }
  // A declared size that lies is caught on the real one.
  const real = Object.values(raw).reduce((n, b) => n + b.byteLength, 0);
  if (real > PACK_LIMITS.totalBytes)
    throw new ServiceError("invalid", "the pack is larger than 5 MB", { code: "too_large" });

  const names = Object.keys(raw);
  // A zipped folder: biciclette/pack.json → pack.json.
  const top = names[0]?.split("/")[0];
  const prefix = top && names.every((n) => n.startsWith(`${top}/`)) && !names.includes(top) ? `${top}/` : "";
  const decoder = new TextDecoder("utf-8", { fatal: true });
  const files: Record<string, string> = {};
  for (const name of names) {
    const bytesOf = raw[name] as Uint8Array;
    try {
      files[name.slice(prefix.length)] = decoder.decode(bytesOf);
    } catch {
      throw new ServiceError("invalid", `${name.slice(prefix.length)} is not a text file`, {
        code: "not_text",
        file: name.slice(prefix.length),
      });
    }
  }
  if (Object.keys(files).length === 0) throw new ServiceError("invalid", "the archive is empty", { code: "empty" });
  return files;
}
