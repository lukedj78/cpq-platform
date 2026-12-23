import { oauthProviderAuthServerMetadata } from "@better-auth/oauth-provider";
import { getRequestAuth } from "@/lib/server/auth";

/**
 * ADR 0019 decision 5: the authorization server's metadata (RFC 8414), where an agent looks for it: at the root and
 * under the issuer's path (/.well-known/oauth-authorization-server/api/auth). Better Auth answers it.
 */
export const GET = async (request: Request) => oauthProviderAuthServerMetadata(await getRequestAuth())(request);
