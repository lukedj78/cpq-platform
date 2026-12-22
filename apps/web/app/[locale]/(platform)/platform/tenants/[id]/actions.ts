"use server";

import { capabilityService, ServiceError, tenantService } from "@cpq-platform/services";
import { revalidatePath } from "next/cache";
import { getDb } from "@/lib/server/db";
import { requirePlatformContext } from "@/lib/server/platform";

/**
 * The console's changes to a tenant (board P2). The operator and their platform role come from the session, never
 * from the arguments; the services check the role and record every change in both registers.
 */
export type TenantActionResult = { ok: true } | { ok: false; code: ServiceError["code"]; field?: string };

async function run(id: string, fn: () => Promise<unknown>): Promise<TenantActionResult> {
  try {
    await fn();
  } catch (e) {
    if (e instanceof ServiceError)
      return { ok: false, code: e.code, field: (e.details as { field?: string } | undefined)?.field };
    throw e;
  }
  revalidatePath("/[locale]/platform/tenants", "layout");
  revalidatePath(`/[locale]/platform/tenants/${id}`, "page");
  return { ok: true };
}

/** Board P2 "Capability e limiti": one switch. */
export async function setCapabilityAction(id: string, capability: string, enabled: boolean) {
  return run(id, async () => capabilityService.set(getDb(), await requirePlatformContext(), id, capability, enabled));
}

/** Board P2 "Panoramica": the plan. */
export async function setPlanAction(id: string, plan: string) {
  return run(id, async () => tenantService.update(getDb(), await requirePlatformContext(), id, { plan }));
}

/** Board P2 "Sospendi": with the reason the customer reads (board Z10). */
export async function suspendTenantAction(id: string, reason: string) {
  return run(id, async () =>
    tenantService.update(getDb(), await requirePlatformContext(), id, { status: "suspended", reason }),
  );
}

/** Board P2 "Riattiva": the tenant is active again, its functions as they were. */
export async function reactivateTenantAction(id: string) {
  return run(id, async () => tenantService.update(getDb(), await requirePlatformContext(), id, { status: "active" }));
}
