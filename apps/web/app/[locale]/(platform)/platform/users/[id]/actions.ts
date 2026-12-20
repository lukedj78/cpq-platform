"use server";

import type { PlatformRole } from "@cpq-platform/auth/permissions";
import { platformUserService, ServiceError } from "@cpq-platform/services";
import { revalidatePath } from "next/cache";
import { getDb } from "@/lib/server/db";
import { getPlatformContext } from "@/lib/server/platform";

/**
 * The console's doors into a person's account (boards P17, P18). The operator and their platform role come from the
 * session, never from the arguments; platformUserService checks the role for every action.
 */
export type ActionResult = { ok: true } | { ok: false; code: ServiceError["code"]; message: string };

async function run(id: string, fn: () => Promise<unknown>): Promise<ActionResult> {
  try {
    await fn();
  } catch (e) {
    if (e instanceof ServiceError) return { ok: false, code: e.code, message: e.message };
    throw e;
  }
  revalidatePath("/[locale]/platform/users", "layout");
  revalidatePath(`/[locale]/platform/users/${id}`, "page");
  return { ok: true };
}

export async function banUserAction(id: string, input: { reason: string; days: number | null }) {
  return run(id, async () => platformUserService.ban(getDb(), await getPlatformContext(), id, input));
}

export async function unbanUserAction(id: string) {
  return run(id, async () => platformUserService.unban(getDb(), await getPlatformContext(), id));
}

export async function revokeSessionsAction(id: string, sessionId?: string) {
  return run(id, async () => platformUserService.revokeSessions(getDb(), await getPlatformContext(), id, sessionId));
}

export async function setPlatformRoleAction(id: string, role: PlatformRole | null) {
  return run(id, async () => platformUserService.setRole(getDb(), await getPlatformContext(), id, role));
}
