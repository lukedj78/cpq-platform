"use server";

import {
  type CustomerField,
  type CustomerInput,
  CustomerInputError,
  customerService,
  ServiceError,
} from "@cpq-platform/services";
import { revalidatePath } from "next/cache";
import { requireServiceContext } from "@/lib/server/context";
import { getDb } from "@/lib/server/db";

export type CustomerResult =
  { ok: true; id: string } | { ok: false; code: ServiceError["code"]; field?: CustomerField };

async function run(fn: () => Promise<{ id: string }>): Promise<CustomerResult> {
  try {
    const { id } = await fn();
    revalidatePath("/[locale]/app/customers", "layout");
    return { ok: true, id };
  } catch (e) {
    if (e instanceof CustomerInputError) return { ok: false, code: e.code, field: e.field };
    if (e instanceof ServiceError) return { ok: false, code: e.code };
    throw e;
  }
}

/** G17: a new customer, in the active organization. */
export async function createCustomerAction(input: CustomerInput) {
  return run(async () => customerService.create(getDb(), await requireServiceContext(), input));
}

/** G7's Modifica. */
export async function updateCustomerAction(id: string, input: CustomerInput) {
  return run(async () => customerService.update(getDb(), await requireServiceContext(), id, input));
}
