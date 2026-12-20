"use server";

import { platformImpersonationService, type ServiceError } from "@cpq-platform/services";
import { headers } from "next/headers";
import { getAuth } from "@/lib/server/auth";
import { getImpersonation } from "@/lib/server/context";
import { getDb } from "@/lib/server/db";

/**
 * Board Z13 "Termina": ends the support access this session is. Better Auth closes it and gives the operator their
 * own session back; the register records the end. Returns the person, for the console's page to open.
 */
export async function endImpersonationAction(): Promise<
  { ok: true; userId: string } | { ok: false; code: ServiceError["code"] }
> {
  const current = await getImpersonation();
  if (!current) return { ok: false, code: "not_found" };
  await getAuth().api.stopImpersonating({ headers: await headers() });
  await platformImpersonationService.end(getDb(), current);
  return { ok: true, userId: current.userId };
}
