import { apiService } from "@cpq-platform/services";
import { apiRoute } from "@/lib/server/api";

/** POST /api/v1/configurations/validate: the engine's answer and the price; nothing is saved (scope `configure`). */
export const POST = apiRoute(async ({ who, json, db }) => apiService.validate(db, who, await json()));

export const dynamic = "force-dynamic";
