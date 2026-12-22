import { randomUUID } from "node:crypto";
import type { Db } from "@cpq-platform/db";
import { type ApiKeyPrincipal, apiKeyService, ServiceError } from "@cpq-platform/services";
import { getDb } from "@/lib/server/db";
import { takeRequest } from "@/lib/server/rate-limit";

/**
 * REST API v1 (F6.1): the frame every /api/v1 route runs in. It checks the key, counts the request against the
 * key's rate limit, runs the handler, and writes every answer the same way: JSON, a `request-id` header, and on
 * error `{ error: { code, message, details? }, request_id }` with its HTTP status. The rules live in the services
 * (`apiService`); a route only reads its inputs.
 */

const STATUS = {
  invalid_request: 400,
  unauthorized: 401,
  forbidden: 403,
  not_found: 404,
  method_not_allowed: 405,
  conflict: 409,
  rate_limited: 429,
  internal: 500,
} as const;
export type ApiErrorCode = keyof typeof STATUS;

export function apiError(
  requestId: string,
  code: ApiErrorCode,
  message: string,
  details?: unknown,
  headers: Record<string, string> = {},
) {
  return Response.json(
    { error: { code, message, ...(details === undefined ? {} : { details }) }, request_id: requestId },
    { status: STATUS[code], headers: { "request-id": requestId, ...headers } },
  );
}

/** The service's error as the API's: forbidden is 403 here, since the key itself was already accepted. */
function fromService(requestId: string, e: ServiceError, headers: Record<string, string>) {
  const code: ApiErrorCode =
    e.code === "invalid"
      ? "invalid_request"
      : e.code === "not_found"
        ? "not_found"
        : e.code === "conflict"
          ? "conflict"
          : "forbidden";
  return apiError(requestId, code, e.message, e.details, headers);
}

// ---------------------------------------------------------------------------------------------------------------

export interface ApiCall<P> {
  db: Db;
  who: ApiKeyPrincipal;
  url: URL;
  params: P;
  /** The JSON body; `invalid_request` when it is not JSON. */
  json(): Promise<unknown>;
}

/** One route method: `fn` returns the body (200) or `{ status, body }`. */
export function apiRoute<P = Record<string, never>>(
  fn: (call: ApiCall<P>) => Promise<unknown | { status: number; body: unknown }>,
) {
  return async (request: Request, context: { params: Promise<P> }) => {
    const requestId = `req_${randomUUID().replaceAll("-", "")}`;
    const db = getDb();
    let who: ApiKeyPrincipal;
    try {
      who = await apiKeyService.authenticate(db, request.headers.get("authorization"));
    } catch {
      return apiError(
        requestId,
        "unauthorized",
        "a valid API key is required: Authorization: Bearer cpq_live_…",
        undefined,
        { "www-authenticate": 'Bearer realm="api"' },
      );
    }
    const limit = takeRequest(who.keyId);
    if (!limit.ok)
      return apiError(requestId, "rate_limited", "too many requests: wait and retry", undefined, {
        ...limit.headers,
        "retry-after": String(limit.reset),
      });
    const headers = { "request-id": requestId, ...limit.headers };
    try {
      const result = await fn({
        db,
        who,
        url: new URL(request.url),
        params: await context.params,
        json: async () => {
          try {
            return await request.json();
          } catch {
            throw new ServiceError("invalid", "the body is not valid JSON");
          }
        },
      });
      const r =
        result && typeof result === "object" && "status" in result && "body" in result
          ? (result as { status: number; body: unknown })
          : { status: 200, body: result };
      return Response.json(r.body, { status: r.status, headers });
    } catch (e) {
      if (e instanceof ServiceError) return fromService(requestId, e, limit.headers);
      console.error("api v1", requestId, e);
      return apiError(requestId, "internal", "something went wrong on our side", undefined, limit.headers);
    }
  };
}
