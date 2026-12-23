import { apiService } from "@cpq-platform/services";
import { apiRoute } from "@/lib/server/api";

/** PUT /api/v1/requests/{id}/external-reference: the ERP's number for the request; marks it imported (`integrations:write`). */
export const PUT = apiRoute<{ id: string }>(async ({ who, params, json, db }) =>
  apiService.setRequestExternal(db, who, params.id, await json()),
);

export const dynamic = "force-dynamic";
