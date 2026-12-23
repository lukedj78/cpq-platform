import { apiService } from "@cpq-platform/services";
import { apiRoute } from "@/lib/server/api";

/** GET /api/v1/requests/{id}: the request as request.created carried it, with status and reference (`requests:read`). */
export const GET = apiRoute<{ id: string }>(({ who, params, db }) => apiService.getRequest(db, who, params.id));

export const dynamic = "force-dynamic";
