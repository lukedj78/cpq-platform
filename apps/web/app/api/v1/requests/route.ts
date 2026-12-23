import { apiService } from "@cpq-platform/services";
import { apiRoute } from "@/lib/server/api";

/** GET /api/v1/requests: the website configurator's requests, newest first, `?imported=` to filter (`requests:read`). */
export const GET = apiRoute(({ who, url, db }) =>
  apiService.listRequests(db, who, {
    limit: url.searchParams.get("limit"),
    cursor: url.searchParams.get("cursor"),
    imported: url.searchParams.get("imported"),
  }),
);

export const dynamic = "force-dynamic";
