"use server";

import { PACK_LIMITS } from "@cpq-platform/engine";
import { platformPackService, readPackArchive, ServiceError } from "@cpq-platform/services";
import { revalidatePath } from "next/cache";
import { getDb } from "@/lib/server/db";
import { requirePlatformContext } from "@/lib/server/platform";

/** Why an upload was refused before or instead of a report: the dialog words each one. */
export type UploadRefusal =
  "not_pack" | "not_zip" | "not_text" | "too_large" | "too_many" | "empty" | "conflict" | "generic";

export type UploadResult =
  | { ok: true; packId: string; version: number; name: string; errors: number; warnings: number }
  | { ok: false; reason: UploadRefusal; file?: string };

/**
 * Board P27. The browser always sends a .zip (it zips a folder itself); the archive and every
 * file in it are checked here and in validatePack, never trusted. The version lands as a draft
 * with its report, whatever the report says.
 */
export async function uploadPackAction(form: FormData): Promise<UploadResult> {
  try {
    const ctx = await requirePlatformContext();
    const archive = form.get("archive");
    if (!(archive instanceof File)) return { ok: false, reason: "not_zip" };
    if (archive.size > PACK_LIMITS.totalBytes) return { ok: false, reason: "too_large" };
    const files = readPackArchive(new Uint8Array(await archive.arrayBuffer()));
    const { packId, version, report } = await platformPackService.upload(getDb(), ctx, files);
    revalidatePath("/[locale]/platform/packs", "layout");
    const count = (level: "error" | "warning") => report.findings.filter((f) => f.level === level).length;
    return {
      ok: true,
      packId,
      version,
      name: report.pack?.name ?? packId,
      errors: count("error"),
      warnings: count("warning"),
    };
  } catch (e) {
    if (!(e instanceof ServiceError)) throw e;
    if (e.code === "conflict") return { ok: false, reason: "conflict" };
    const d = e.details as { code?: UploadRefusal; file?: string; findings?: unknown } | undefined;
    if (d?.code) return { ok: false, reason: d.code, file: d.file };
    // upload() refuses a set of files with no readable pack.json, with the report as details.
    if (d?.findings) return { ok: false, reason: "not_pack" };
    if (e.code === "forbidden") throw e;
    return { ok: false, reason: "generic" };
  }
}

export type PublishResult = { ok: true } | { ok: false; reason: "failed" | "confirm" | "conflict" | "generic" };

/**
 * Board P29. The service validates the version again with the engine running now: a version that
 * no longer passes stays a draft with its new report, which the page then shows.
 */
export async function publishPackAction(
  packId: string,
  version: number,
  confirmWarnings: boolean,
): Promise<PublishResult> {
  try {
    const ctx = await requirePlatformContext();
    await platformPackService.publish(getDb(), ctx, packId, version, { confirmWarnings });
    return { ok: true };
  } catch (e) {
    if (!(e instanceof ServiceError) || e.code === "forbidden") throw e;
    if (e.code === "conflict") return { ok: false, reason: "conflict" };
    if (e.code === "invalid") {
      const d = e.details as { ok?: boolean } | undefined;
      return { ok: false, reason: d?.ok === false ? "failed" : "confirm" };
    }
    return { ok: false, reason: "generic" };
  } finally {
    revalidatePath("/[locale]/platform/packs", "layout");
  }
}

/** Board P30: tenants can no longer start from the version; what they made from it stays theirs. */
export async function withdrawPackAction(packId: string, version: number, reason: string): Promise<{ ok: boolean }> {
  try {
    const ctx = await requirePlatformContext();
    await platformPackService.withdraw(getDb(), ctx, packId, version, reason);
    return { ok: true };
  } catch (e) {
    if (!(e instanceof ServiceError) || e.code === "forbidden") throw e;
    return { ok: false };
  } finally {
    revalidatePath("/[locale]/platform/packs", "layout");
  }
}

/** Board P31: every tenant, or only the chosen ones. Products already made never change. */
export async function setPackAccessAction(
  packId: string,
  audience: "all" | "selected",
  tenantIds: string[],
): Promise<{ ok: boolean }> {
  try {
    const ctx = await requirePlatformContext();
    await platformPackService.setAccess(getDb(), ctx, packId, { audience, tenantIds });
    return { ok: true };
  } catch (e) {
    if (!(e instanceof ServiceError) || e.code === "forbidden") throw e;
    return { ok: false };
  } finally {
    revalidatePath("/[locale]/platform/packs", "layout");
  }
}
