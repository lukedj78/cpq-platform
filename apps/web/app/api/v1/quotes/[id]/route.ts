import { apiService } from "@cpq-platform/services";
import { apiRoute } from "@/lib/server/api";

/** GET /api/v1/quotes/{id}: the quote's snapshot, as the webhooks carry it, and its status (scope `quotes:read`). */
export const GET = apiRoute<{ id: string }>(({ who, params, db }) => apiService.getQuote(db, who, params.id));

export const dynamic = "force-dynamic";
