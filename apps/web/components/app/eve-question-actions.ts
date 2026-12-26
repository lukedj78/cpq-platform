"use server";

import { type EveQuestion, eveProposalsService, type ServiceContext, ServiceError } from "@cpq-platform/services";
import { revalidatePath } from "next/cache";
import { requireServiceContext } from "@/lib/server/context";
import { getDb } from "@/lib/server/db";

type Result<T> = { ok: true; data: T } | { ok: false };

/** A person's side of eve's questions (F4.7): the answer is saved as they wrote it, never through eve. */
async function run<T>(fn: (ctx: ServiceContext) => Promise<T>): Promise<Result<T>> {
  try {
    return { ok: true, data: await fn(await requireServiceContext()) };
  } catch (e) {
    if (e instanceof ServiceError) return { ok: false };
    throw e;
  }
}

export async function openQuestionsAction(productId: string): Promise<Result<EveQuestion[]>> {
  return run((ctx) => eveProposalsService.openQuestions(getDb(), ctx, productId));
}

export async function answerQuestionAction(id: string, answer: string): Promise<Result<void>> {
  const r = await run((ctx) => eveProposalsService.answer(getDb(), ctx, id, answer));
  revalidatePath("/[locale]/app", "layout");
  return r;
}

export async function dismissQuestionAction(id: string): Promise<Result<void>> {
  const r = await run((ctx) => eveProposalsService.dismiss(getDb(), ctx, id));
  revalidatePath("/[locale]/app", "layout");
  return r;
}
