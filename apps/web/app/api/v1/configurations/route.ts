import { apiService } from "@cpq-platform/services";
import { apiRoute } from "@/lib/server/api";

/** POST /api/v1/configurations: saves a configuration on a published product (scope `configure`). */
export const POST = apiRoute(async ({ who, json, db }) => ({
  status: 201,
  body: await apiService.saveConfiguration(db, who, await json()),
}));

export const dynamic = "force-dynamic";
