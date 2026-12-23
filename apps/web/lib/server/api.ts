import { randomUUID } from "node:crypto";
import type { Db } from "@cpq-platform/db";
import { type ApiKeyPrincipal, annotate, apiKeyService, apiService, ServiceError } from "@cpq-platform/services";
import { getDb } from "@/lib/server/db";
import { errorFields, log } from "@/lib/server/log";

/**
 * REST API v1 (F6.1): the frame every /api/v1 route runs in. It checks the key, counts the request against the
 * key's rate limit (in the database, shared by every server), runs the handler, and writes every answer the same way: JSON, a `request-id` header, and on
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

/**
 * One route method: `fn` returns the body (200) or `{ status, body }`. With `idempotent`, a request that carries
 * `Idempotency-Key` runs once: a repeat gets the first answer back, with `idempotent-replayed: true`.
 */
export function apiRoute<P = Record<string, never>>(
  fn: (call: ApiCall<P>) => Promise<unknown | { status: number; body: unknown }>,
  opts: { idempotent?: boolean } = {},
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
    annotate({ "cpq.request_id": requestId, "cpq.organization": who.organizationId, "cpq.api_key": who.keyId });
    const limit = await apiService.takeRequest(db, who);
    if (!limit.ok)
      return apiError(requestId, "rate_limited", "too many requests: wait and retry", undefined, {
        ...limit.headers,
        "retry-after": String(limit.reset),
      });
    try {
      const url = new URL(request.url);
      const raw = request.method === "GET" ? "" : await request.text();
      const run = async () => {
        const result = await fn({
          db,
          who,
          url,
          params: await context.params,
          json: async () => {
            try {
              return JSON.parse(raw);
            } catch {
              throw new ServiceError("invalid", "the body is not valid JSON");
            }
          },
        });
        return result && typeof result === "object" && "status" in result && "body" in result
          ? (result as { status: number; body: unknown })
          : { status: 200, body: result };
      };
      const answer = opts.idempotent
        ? await apiService.idempotent(
            db,
            who,
            { key: request.headers.get("idempotency-key"), method: request.method, path: url.pathname, body: raw },
            run,
          )
        : await run();
      return Response.json(answer.body, {
        status: answer.status,
        headers: {
          "request-id": requestId,
          ...limit.headers,
          ...("replayed" in answer && answer.replayed ? { "idempotent-replayed": "true" } : {}),
        },
      });
    } catch (e) {
      if (e instanceof ServiceError) return fromService(requestId, e, limit.headers);
      log("error", "api request failed", { requestId, method: request.method, ...errorFields(e) });
      return apiError(requestId, "internal", "something went wrong on our side", undefined, limit.headers);
    }
  };
}
