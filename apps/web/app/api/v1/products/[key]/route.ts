import { apiService } from "@cpq-platform/services";
import { apiRoute } from "@/lib/server/api";

/** GET /api/v1/products/{key}: the latest published version (or `?version=`) and its model (scope `configure`). */
export const GET = apiRoute<{ key: string }>(({ who, url, params, db }) =>
  apiService.getProduct(db, who, params.key, url.searchParams.get("version")),
);

export const dynamic = "force-dynamic";
