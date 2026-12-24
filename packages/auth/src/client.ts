import { oauthProviderClient } from "@better-auth/oauth-provider/client";
import { passkeyClient } from "@better-auth/passkey/client";
import { adminClient, emailOTPClient, magicLinkClient, organizationClient } from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";
import { ac, platformAc, platformRoles, roles } from "./permissions.ts";

/** Browser client. Same origin as the app, so no baseURL. */
export const authClient = createAuthClient({
  plugins: [
    emailOTPClient(),
    magicLinkClient(),
    passkeyClient(),
    organizationClient({ ac, roles }),
    adminClient({ ac: platformAc, roles: platformRoles }),
    // B15: on a sign-in an agent's authorization sent here, carries its signed request so the flow goes on.
    oauthProviderClient(),
  ],
});
