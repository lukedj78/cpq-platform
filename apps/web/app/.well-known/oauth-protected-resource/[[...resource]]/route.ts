import { MCP_SCOPES } from "@cpq-platform/auth";
import { readEnv } from "@cpq-platform/config";

/**
 * ADR 0019 decision 5: the MCP server's protected resource metadata (RFC 9728). An agent that gets a 401 from
 * /api/mcp reads here which authorization server issues its tokens and with which scopes.
 */
export function GET() {
  const app = new URL(readEnv().APP_URL).origin;
  return Response.json(
    {
      resource: `${app}/api/mcp`,
      authorization_servers: [`${app}/api/auth`],
      scopes_supported: [...MCP_SCOPES],
      bearer_methods_supported: ["header"],
      resource_name: "CPQ Platform MCP",
      resource_documentation: "https://github.com/lukedj78/cpq-platform/blob/main/docs/integrations/mcp.md",
    },
    { headers: { "cache-control": "public, max-age=3600", "access-control-allow-origin": "*" } },
  );
}
