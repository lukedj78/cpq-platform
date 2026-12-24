"use server";

import type { PlatformRole } from "@cpq-platform/auth/permissions";
import { platformUserService, ServiceError } from "@cpq-platform/services";
import { revalidatePath } from "next/cache";
import { getDb } from "@/lib/server/db";
import { requirePlatformContext } from "@/lib/server/platform";

export type InviteOperatorResult = { ok: true } | { ok: false; code: ServiceError["code"] };

/** Board P10. The operator who invites and their role come from the session; the service checks it. */
export async function inviteOperatorAction(email: string, role: PlatformRole): Promise<InviteOperatorResult> {
  try {
    await platformUserService.inviteOperator(getDb(), await requirePlatformContext(), { email, role });
  } catch (e) {
    if (e instanceof ServiceError) return { ok: false, code: e.code };
    throw e;
  }
  revalidatePath("/[locale]/platform/operators", "page");
  return { ok: true };
}
