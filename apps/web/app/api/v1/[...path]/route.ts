import { randomUUID } from "node:crypto";
import { apiError } from "@/lib/server/api";

/** Any address under /api/v1 that no route serves: the API's JSON error, not the app's 404 page. */
const notFound = (request: Request) =>
  apiError(
    `req_${randomUUID().replaceAll("-", "")}`,
    "not_found",
    `no such endpoint: ${request.method} ${new URL(request.url).pathname} (see /api/v1/openapi.json)`,
  );

export const GET = notFound;
export const POST = notFound;
export const PUT = notFound;
export const PATCH = notFound;
export const DELETE = notFound;
