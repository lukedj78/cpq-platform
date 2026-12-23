"use server";

import {
  type DataTableInput,
  DataTableInputError,
  type DataTableProblem,
  dataTableService,
  ServiceError,
} from "@cpq-platform/services";
import { revalidatePath } from "next/cache";
import { requireServiceContext } from "@/lib/server/context";
import { getDb } from "@/lib/server/db";

export type DataTableResult =
  { ok: true; id: string; drafts?: number } | { ok: false; code: ServiceError["code"]; problem?: DataTableProblem };

async function run(fn: () => Promise<{ id: string; drafts?: number }>): Promise<DataTableResult> {
  try {
    const r = await fn();
    revalidatePath("/[locale]/app/tables", "layout");
    revalidatePath("/[locale]/app/products", "layout");
    return { ok: true, ...r };
  } catch (e) {
    if (e instanceof DataTableInputError) return { ok: false, code: e.code, problem: e.problem };
    if (e instanceof ServiceError) return { ok: false, code: e.code };
    throw e;
  }
}

/** D18's «Nuova tabella». */
export async function createDataTableAction(input: DataTableInput & { name: string }) {
  return run(async () => dataTableService.create(getDb(), await requireServiceContext(), input));
}

/** D29: the table with its rows; the drafts that hold it follow. */
export async function saveDataTableAction(id: string, input: DataTableInput) {
  return run(async () => dataTableService.save(getDb(), await requireServiceContext(), id, input));
}
