import { apiService } from "@cpq-platform/services";
import { apiRoute } from "@/lib/server/api";

/** POST /api/v1/quotes/{id}/events: `sent`, `accepted` or `declined`, as G4 records them (scope `quotes:write`). */
export const POST = apiRoute<{ id: string }>(
  async ({ who, params, json, db }) => ({
    status: 201,
    body: await apiService.recordQuoteEvent(db, who, params.id, await json()),
  }),
  { idempotent: true },
);

export const dynamic = "force-dynamic";
