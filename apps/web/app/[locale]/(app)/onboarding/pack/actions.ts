"use server";

import { configuratorService, ServiceError } from "@cpq-platform/services";
import { revalidatePath } from "next/cache";
import { requireServiceContext } from "@/lib/server/context";
import { getDb } from "@/lib/server/db";

/**
 * Board B11: the new organization's first configurator, named after the Industry Pack it starts from. No pack
 * (null) creates nothing: the owner starts from scratch, with eve or by hand.
 */
export async function choosePackAction(sector: string | null) {
  try {
    if (sector === null) return { ok: true } as const;
    const db = getDb();
    const ctx = await requireServiceContext();
    const pack = (await configuratorService.sectors(db, ctx)).find((s) => s.id === sector);
    if (!pack) return { ok: false, code: "not_found" } as const;
    await configuratorService.create(db, ctx, { name: pack.name, sector: pack.id });
    revalidatePath("/[locale]/app", "layout");
    return { ok: true } as const;
  } catch (e) {
    if (e instanceof ServiceError) return { ok: false, code: e.code } as const;
    throw e;
  }
}
