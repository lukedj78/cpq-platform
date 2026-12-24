"use server";

import {
  type OrganizationField,
  type OrganizationInput,
  type OrganizationSettings,
  organizationSettingsService,
  ServiceError,
} from "@cpq-platform/services";
import { revalidatePath } from "next/cache";
import { requireServiceContext } from "@/lib/server/context";
import { getDb } from "@/lib/server/db";

export type SaveOrganizationResult =
  | { ok: true; organization: OrganizationSettings }
  | { ok: false; code: ServiceError["code"]; field?: OrganizationField };

/** C9's "Salva": the organization's data, checked again on the server; the frame shows the new name at once. */
export async function saveOrganizationAction(input: OrganizationInput): Promise<SaveOrganizationResult> {
  try {
    const organization = await organizationSettingsService.update(getDb(), await requireServiceContext(), input);
    revalidatePath("/[locale]/app", "layout");
    return { ok: true, organization };
  } catch (e) {
    if (e instanceof ServiceError)
      return { ok: false, code: e.code, field: (e.details as { field?: OrganizationField } | undefined)?.field };
    throw e;
  }
}
