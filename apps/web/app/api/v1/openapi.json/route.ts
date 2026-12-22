import { openapi } from "@/lib/api/openapi";

/** GET /api/v1/openapi.json: the API's description, public (no key), for SDKs and tools. */
export function GET() {
  return Response.json(openapi, { headers: { "cache-control": "public, max-age=300" } });
}
