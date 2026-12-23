import { apiService } from "@cpq-platform/services";
import { apiRoute } from "@/lib/server/api";

/** PUT /api/v1/quotes/{id}/external-reference: the ERP's number for the quote; marks it imported (`integrations:write`). */
export const PUT = apiRoute<{ id: string }>(async ({ who, params, json, db }) =>
  apiService.setQuoteExternal(db, who, params.id, await json()),
);

export const dynamic = "force-dynamic";
