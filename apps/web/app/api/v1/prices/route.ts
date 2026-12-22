import { apiService } from "@cpq-platform/services";
import { apiRoute } from "@/lib/server/api";

/** POST /api/v1/prices: the price of a configuration at a date; nothing is saved (scope `configure`). */
export const POST = apiRoute(async ({ who, json, db }) => apiService.price(db, who, await json()));

export const dynamic = "force-dynamic";
