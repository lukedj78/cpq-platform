"use server";

import { configuratorService, ServiceError } from "@cpq-platform/services";
import { revalidatePath } from "next/cache";
import { requireServiceContext } from "@/lib/server/context";
import { getDb } from "@/lib/server/db";

/** Wireframe D44: a new configurator, from an Industry Pack sector or (null) from scratch. */
export async function createConfiguratorAction(input: { name: string; sector: string | null }) {
  try {
    const row = await configuratorService.create(getDb(), await requireServiceContext(), input);
    revalidatePath("/[locale]/app", "layout");
    return { ok: true, data: { id: row.id } } as const;
  } catch (e) {
    if (e instanceof ServiceError) return { ok: false, code: e.code } as const;
    throw e;
  }
}

/** Board D47 and D43's «Archiviati»: archive a configurator with products, restore it, or delete an empty one. */
export async function changeConfiguratorAction(id: string, change: "archive" | "restore" | "delete") {
  try {
    const db = getDb();
    const ctx = await requireServiceContext();
    if (change === "archive") await configuratorService.archive(db, ctx, id);
    else if (change === "restore") await configuratorService.restore(db, ctx, id);
    else await configuratorService.remove(db, ctx, id);
    revalidatePath("/[locale]/app", "layout");
    return { ok: true } as const;
  } catch (e) {
    if (e instanceof ServiceError) return { ok: false, code: e.code } as const;
    throw e;
  }
}
