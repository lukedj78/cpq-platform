"use server";

import {
  type PriceListField,
  type PriceListInput,
  PriceListInputError,
  priceListService,
  ServiceError,
} from "@cpq-platform/services";
import { revalidatePath } from "next/cache";
import { requireServiceContext } from "@/lib/server/context";
import { getDb } from "@/lib/server/db";

export type PriceListResult =
  { ok: true; id: string } | { ok: false; code: ServiceError["code"]; field?: PriceListField };

async function run(fn: () => Promise<{ id: string }>): Promise<PriceListResult> {
  try {
    const { id } = await fn();
    revalidatePath("/[locale]/app/price-lists", "layout");
    revalidatePath("/[locale]/app/customers", "layout");
    return { ok: true, id };
  } catch (e) {
    if (e instanceof PriceListInputError) return { ok: false, code: e.code, field: e.field };
    if (e instanceof ServiceError) return { ok: false, code: e.code };
    throw e;
  }
}

/** D30's «Nuovo listino», and D31's «Duplica» (`from`). */
export async function createPriceListAction(input: { name: string; from?: string }) {
  return run(async () => priceListService.create(getDb(), await requireServiceContext(), input));
}

/** D31's «Salva»: the terms, and a new published version. */
export async function savePriceListAction(id: string, input: PriceListInput) {
  return run(async () => priceListService.save(getDb(), await requireServiceContext(), id, input));
}

/** D31's «Elimina», on a draft only: one that was published stays. */
export async function deletePriceListAction(id: string) {
  return run(async () => priceListService.deleteDraft(getDb(), await requireServiceContext(), id));
}
