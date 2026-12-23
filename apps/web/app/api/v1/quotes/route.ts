import { apiService } from "@cpq-platform/services";
import { apiRoute } from "@/lib/server/api";

/** GET /api/v1/quotes: newest first, `?status=` and `?imported=` to filter (scope `quotes:read`). */
export const GET = apiRoute(({ who, url, db }) =>
  apiService.listQuotes(db, who, {
    limit: url.searchParams.get("limit"),
    cursor: url.searchParams.get("cursor"),
    status: url.searchParams.get("status"),
    imported: url.searchParams.get("imported"),
  }),
);

/** POST /api/v1/quotes: issues a quote from a saved configuration (scope `quotes:write`). */
export const POST = apiRoute(
  async ({ who, json, db }) => ({
    status: 201,
    body: await apiService.createQuote(db, who, await json()),
  }),
  { idempotent: true },
);

export const dynamic = "force-dynamic";
