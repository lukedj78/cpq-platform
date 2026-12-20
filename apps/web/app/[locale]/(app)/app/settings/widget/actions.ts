"use server";

import { ServiceError, type WidgetSettingsView, widgetService } from "@cpq-platform/services";
import { revalidatePath } from "next/cache";
import { requireServiceContext } from "@/lib/server/context";
import { getDb } from "@/lib/server/db";

export type SaveWidgetResult =
  { ok: true; settings: WidgetSettingsView } | { ok: false; code: ServiceError["code"]; field?: string };

/** C8: saves the widget's settings as they change; the widget is on while it offers at least one product. */
export async function saveWidgetSettingsAction(input: Omit<WidgetSettingsView, "enabled">): Promise<SaveWidgetResult> {
  try {
    const settings = await widgetService.saveSettings(getDb(), await requireServiceContext(), {
      ...input,
      enabled: input.productIds.length > 0,
    });
    revalidatePath("/[locale]/app/settings/widget", "page");
    return { ok: true, settings };
  } catch (e) {
    if (e instanceof ServiceError)
      return { ok: false, code: e.code, field: (e.details as { field?: string } | undefined)?.field };
    throw e;
  }
}
