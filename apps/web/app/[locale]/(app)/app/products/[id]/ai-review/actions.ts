"use server";

import { eveProposalsService, type ServiceContext, ServiceError } from "@cpq-platform/services";
import { revalidatePath } from "next/cache";
import { requireServiceContext } from "@/lib/server/context";
import { getDb } from "@/lib/server/db";
import type { ActionResult } from "../../actions";

/** A person's decisions on eve's proposals (F4.5): the service checks the role and asks the engine again. */
async function decide<T>(fn: (ctx: ServiceContext) => Promise<T>): Promise<ActionResult<T>> {
  try {
    const data = await fn(await requireServiceContext());
    revalidatePath("/[locale]/app", "layout");
    return { ok: true, data };
  } catch (e) {
    if (e instanceof ServiceError) return { ok: false, code: e.code, message: e.message, details: e.details };
    throw e;
  }
}

export async function acceptProposalAction(id: string, edit?: unknown) {
  return decide((ctx) => eveProposalsService.accept(getDb(), ctx, id, edit));
}

export async function rejectProposalAction(id: string) {
  return decide((ctx) => eveProposalsService.reject(getDb(), ctx, id));
}

export async function acceptConfidentAction(productId: string) {
  return decide((ctx) => eveProposalsService.acceptConfident(getDb(), ctx, productId));
}

export async function rejectRestAction(productId: string) {
  return decide((ctx) => eveProposalsService.rejectRest(getDb(), ctx, productId));
}
