/**
 * The MCP server over HTTP (Streamable HTTP, stateless): one fetch-shaped function the app mounts at /api/mcp.
 * Before any MCP message is read it checks the key (`Authorization: Bearer cpq_live_…`, with `configure` or
 * `models:draft`) and counts the request against the key's limit, the same budget the REST API counts (F6.3.3).
 */
import { apiService, mcpService, ServiceError } from "@cpq-platform/services";
import { createMcpHandler, type McpHttpHandler } from "@modelcontextprotocol/server";
import { createServer, type Db } from "./server.ts";

function refusal(status: number, code: string, message: string, headers: Record<string, string> = {}) {
  return Response.json(
    { jsonrpc: "2.0", id: null, error: { code: -32001, message, data: { code } } },
    { status, headers },
  );
}

export interface McpFetchOptions {
  /** Reports what went wrong on our side (never sent to the client). */
  onerror?: (error: Error) => void;
  /**
   * Where an agent learns how to get a token (RFC 9728), named on every 401 so OAuth clients find the sign-in
   * (ADR 0019 decision 5). API keys work without it.
   */
  resourceMetadata?: string;
}

/** `fetch(request)` for the organization MCP server, on `db`. */
export function createMcpFetch(db: Db, opts: McpFetchOptions = {}) {
  const handler: McpHttpHandler = createMcpHandler(
    ({ authInfo }) => {
      const who = authInfo?.extra?.who;
      if (!who) throw new Error("mcp: a request reached the server without its key");
      return createServer(db, who as Parameters<typeof createServer>[1]);
    },
    { onerror: opts.onerror },
  );

  return async (request: Request): Promise<Response> => {
    let who: Awaited<ReturnType<typeof mcpService.authenticate>>;
    try {
      who = await mcpService.authenticate(db, request.headers.get("authorization"));
    } catch (e) {
      if (e instanceof ServiceError && e.details) return refusal(403, "forbidden", e.message);
      return refusal(401, "unauthorized", "a valid API key or OAuth token is required: Authorization: Bearer …", {
        "www-authenticate": opts.resourceMetadata
          ? `Bearer realm="mcp", resource_metadata="${opts.resourceMetadata}"`
          : 'Bearer realm="mcp"',
      });
    }
    const limit = await apiService.takeRequest(db, who);
    if (!limit.ok)
      return refusal(429, "rate_limited", "too many requests: wait and retry", {
        ...limit.headers,
        "retry-after": String(limit.reset),
      });
    const response = await handler.fetch(request, {
      authInfo: { token: "", clientId: who.keyId, scopes: who.scopes, extra: { who } },
    });
    const headers = new Headers(response.headers);
    for (const [k, v] of Object.entries(limit.headers)) headers.set(k, v);
    return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
  };
}
