"use server";

import type { Selections } from "@cpq-platform/engine";
import { ServiceError, widgetService } from "@cpq-platform/services";
import { after } from "next/server";
import { getDb } from "@/lib/server/db";
import { confirmToCustomer } from "@/lib/widget/confirm-customer";
import { notifySales } from "@/lib/widget/notify-sales";

export type WidgetRequestResult =
  | { ok: true; code: string; email: string; organizationName: string }
  | { ok: false; reason: "invalid" | "stale" | "too_many" | "unavailable"; field?: string };

/** H7: the choices a code names, or null when there is none like it here. */
export async function resumeWidgetAction(input: {
  organizationSlug: string;
  productKey: string;
  code: string;
}): Promise<Selections | null> {
  try {
    return await widgetService.resume(getDb(), {
      organizationSlug: String(input.organizationSlug),
      productKey: String(input.productKey),
      code: String(input.code).slice(0, 40),
    });
  } catch (e) {
    if (e instanceof ServiceError && e.code === "not_found") return null;
    throw e;
  }
}

/**
 * H2 → H3: the end customer's quote request. No session: the organization and the product come from the widget's
 * address, and the server runs the engine again on the version configured (ADR 0012). The service stops an address
 * after a few requests an hour.
 */
export async function sendWidgetRequestAction(input: {
  organizationSlug: string;
  productKey: string;
  versionId: string;
  selections: Selections;
  contact: { name: string; email: string; phone: string; postcode: string; message: string; consent: boolean };
  locale: string;
}): Promise<WidgetRequestResult> {
  try {
    const sent = await widgetService.submit(getDb(), {
      organizationSlug: input.organizationSlug,
      productKey: input.productKey,
      versionId: input.versionId,
      selections: input.selections,
      contact: input.contact,
      locale: input.locale === "it" ? "it" : "en",
      date: new Date().toISOString().slice(0, 10),
    });
    // F6.8.13: the sellers hear of it by email, with the configuration attached, once the answer has left.
    after(() => notifySales({ organizationId: sent.organizationId, requestId: sent.requestId }));
    // F6.8.2 (M8): and the person who asked gets a confirmation with the code.
    after(() => confirmToCustomer({ organizationId: sent.organizationId, requestId: sent.requestId }));
    return { ok: true, code: sent.code, email: sent.email, organizationName: sent.organizationName };
  } catch (e) {
    if (!(e instanceof ServiceError)) throw e;
    const details = (e.details ?? {}) as { field?: string; reason?: string };
    if (e.code === "conflict") return { ok: false, reason: "stale" };
    if (e.code === "forbidden") return { ok: false, reason: "too_many" };
    if (e.code === "not_found") return { ok: false, reason: "unavailable" };
    return { ok: false, reason: "invalid", field: details.field };
  }
}
