"use server";

import {
  type CommandPreview,
  type DraftView,
  eveTestsService,
  modelService,
  packUpdateService,
  ServiceError,
} from "@cpq-platform/services";
import { revalidatePath } from "next/cache";
import { requireServiceContext } from "@/lib/server/context";
import { getDb } from "@/lib/server/db";

/**
 * The studio's only doors into the model. Each one reads tenant, user and role from the session
 * (never from the arguments) and goes through modelService, so the UI, eve and MCP share the
 * same rules (ADR 0004).
 */
export type ActionResult<T = undefined> =
  { ok: true; data: T } | { ok: false; code: ServiceError["code"]; message: string; details?: unknown };

async function run<T>(fn: () => Promise<T>): Promise<ActionResult<T>> {
  try {
    return { ok: true, data: await fn() };
  } catch (e) {
    if (e instanceof ServiceError) return { ok: false, code: e.code, message: e.message, details: e.details };
    throw e;
  }
}

const touch = (productId?: string) => {
  revalidatePath("/[locale]/app/products", "layout");
  if (productId) revalidatePath(`/[locale]/app/products/${productId}`, "page");
};

export async function createProductAction(input: { configuratorId: string; key: string; name: string }) {
  const r = await run(async () => modelService.createProduct(getDb(), await requireServiceContext(), input));
  touch();
  return r.ok ? ({ ok: true, data: { id: r.data.id } } as const) : r;
}

export async function createFromPackAction(input: {
  configuratorId: string;
  packId: string;
  name: string;
  key?: string;
}) {
  const r = await run(async () => modelService.createFromPack(getDb(), await requireServiceContext(), input));
  touch();
  return r.ok ? ({ ok: true, data: { id: r.data.id } } as const) : r;
}

export async function applyCommandAction(productId: string, command: unknown): Promise<ActionResult<DraftView>> {
  const r = await run(async () =>
    modelService.applyCommand(getDb(), await requireServiceContext(), productId, command),
  );
  touch(productId);
  return r;
}

/** The draft as it stands now: after eve applied a change the person accepted (board F1). */
export async function draftAction(productId: string): Promise<ActionResult<DraftView>> {
  const r = await run(async () => modelService.getDraft(getDb(), await requireServiceContext(), productId));
  touch(productId);
  return r;
}

export async function undoAction(productId: string): Promise<ActionResult<DraftView>> {
  const r = await run(async () => modelService.undo(getDb(), await requireServiceContext(), productId));
  touch(productId);
  return r;
}

/** Redo (F1.8.4): puts back the last change undo took off. */
export async function redoAction(productId: string): Promise<ActionResult<DraftView>> {
  const r = await run(async () => modelService.redo(getDb(), await requireServiceContext(), productId));
  touch(productId);
  return r;
}

export async function reviewAction(
  productId: string,
  step: "request" | "approve" | "approveOwn" | "reject",
): Promise<ActionResult<DraftView>> {
  const db = getDb();
  const r = await run(async () => {
    const ctx = await requireServiceContext();
    return step === "request"
      ? modelService.requestReview(db, ctx, productId)
      : step === "approve" || step === "approveOwn"
        ? modelService.approve(db, ctx, productId, { own: step === "approveOwn" })
        : modelService.reject(db, ctx, productId);
  });
  touch(productId);
  return r;
}

export async function publishAction(productId: string, note?: string) {
  const r = await run(async () => modelService.publish(getDb(), await requireServiceContext(), productId, note));
  touch(productId);
  return r.ok ? ({ ok: true, data: { number: r.data.number } } as const) : r;
}

export async function saveTestCaseAction(productId: string, input: unknown, testCaseId?: string) {
  const r = await run(async () =>
    modelService.saveTestCase(getDb(), await requireServiceContext(), productId, input, testCaseId),
  );
  touch(productId);
  return r.ok ? ({ ok: true, data: { id: r.data.id } } as const) : r;
}

/** Board E5 (F4.4): a person takes a test eve proposed, as it is or changed, or refuses it. */
export async function acceptTestAction(id: string, edit?: unknown) {
  const r = await run(async () => eveTestsService.accept(getDb(), await requireServiceContext(), id, edit));
  revalidatePath("/[locale]/app", "layout");
  return r;
}

export async function rejectTestAction(id: string) {
  const r = await run(async () => eveTestsService.reject(getDb(), await requireServiceContext(), id));
  revalidatePath("/[locale]/app", "layout");
  return r;
}

export async function deleteTestCaseAction(productId: string, testCaseId: string) {
  const r = await run(async () =>
    modelService.deleteTestCase(getDb(), await requireServiceContext(), productId, testCaseId),
  );
  touch(productId);
  return r;
}

export async function runTestsAction(productId: string) {
  return run(async () => modelService.runTests(getDb(), await requireServiceContext(), productId));
}

/** Board D46: the chosen sides of a pack update become a new draft, reviewed and published as usual. */
export async function createPackDraftAction(productId: string, choices: Record<string, "pack" | "mine">) {
  const r = await run(async () =>
    packUpdateService.createDraft(getDb(), await requireServiceContext(), productId, choices),
  );
  touch(productId);
  return r;
}

/** Board D28: from a day on the version takes no new configuration and points to another one. */
export async function deprecateVersionAction(
  productId: string,
  input: { versionId: string; from: string; replacedBy: string; notify: boolean },
) {
  const r = await run(async () => modelService.deprecateVersion(getDb(), await requireServiceContext(), input));
  touch(productId);
  revalidatePath(`/[locale]/app/products/${productId}/versions`, "page");
  return r.ok ? ({ ok: true, data: undefined } as const) : r;
}

/** Board D32: every change of the draft is dropped; it starts again from the published version. */
export async function discardDraftAction(productId: string) {
  const r = await run(async () => modelService.discardDraft(getDb(), await requireServiceContext(), productId));
  touch(productId);
  return r;
}

/** Board D33: what a model file holds, or where the schema refuses it; nothing is imported yet. */
export async function readModelFileAction(file: unknown) {
  return run(async () => modelService.readModelFile(await requireServiceContext(), file));
}

/** Board D33 «Crea la bozza»: the file's model becomes the product's draft. */
export async function importModelAction(productId: string, file: unknown): Promise<ActionResult<DraftView>> {
  const r = await run(async () => modelService.importModel(getDb(), await requireServiceContext(), productId, file));
  touch(productId);
  return r;
}

/** Board D22: the product's name, in the catalogue now and in the draft for the next version. */
export async function renameProductAction(productId: string, name: string) {
  const r = await run(async () => modelService.renameProduct(getDb(), await requireServiceContext(), productId, name));
  touch(productId);
  return r.ok ? ({ ok: true, data: undefined } as const) : r;
}

/** Board D22 and the catalogue's «Archiviati»: archive a product, or bring it back. */
export async function changeProductAction(productId: string, change: "archive" | "restore") {
  const r = await run(async () => {
    const db = getDb();
    const ctx = await requireServiceContext();
    if (change === "archive") await modelService.archiveProduct(db, ctx, productId);
    else await modelService.restoreProduct(db, ctx, productId);
  });
  revalidatePath("/[locale]/app", "layout");
  return r;
}

/** Board F5: what a change eve proposes would do to the draft, worked out by the engine and saved nowhere (F4.12.2). */
export async function previewCommandAction(productId: string, command: unknown): Promise<ActionResult<CommandPreview>> {
  return run(async () => modelService.previewCommand(getDb(), await requireServiceContext(), productId, command));
}
