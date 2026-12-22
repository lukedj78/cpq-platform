import { apiService } from "@cpq-platform/services";
import { apiRoute } from "@/lib/server/api";

/** GET /api/v1/configurations/{id} (scope `configure`). */
export const GET = apiRoute<{ id: string }>(({ who, params, db }) => apiService.getConfiguration(db, who, params.id));

export const dynamic = "force-dynamic";
