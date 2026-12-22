import { apiService } from "@cpq-platform/services";
import { apiRoute } from "@/lib/server/api";

/** GET /api/v1/products: the published products, a page at a time (scope `configure`). */
export const GET = apiRoute(({ who, url, db }) =>
  apiService.listProducts(db, who, {
    limit: url.searchParams.get("limit"),
    cursor: url.searchParams.get("cursor"),
  }),
);

export const dynamic = "force-dynamic";
