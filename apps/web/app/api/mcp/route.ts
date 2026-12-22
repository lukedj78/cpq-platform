import { createMcpFetch } from "@cpq-platform/mcp";
import { getDb } from "@/lib/server/db";

/**
 * The organization's MCP server (F6.3, ADR 0019): Streamable HTTP, stateless, with an API key that has `configure`
 * or `models:draft`. The key, its scopes, its limit and every tool are checked in `@cpq-platform/mcp` and the
 * services; this route only mounts it.
 */
let mcp: ReturnType<typeof createMcpFetch> | undefined;
const serve = (request: Request) => {
  mcp ??= createMcpFetch(getDb(), { onerror: (e) => console.error("mcp", e) });
  return mcp(request);
};

export const POST = serve;
export const GET = serve;
export const DELETE = serve;
