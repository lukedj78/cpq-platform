import { passkeyClient } from "@better-auth/passkey/client";
import { adminClient, emailOTPClient, organizationClient } from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";
import { ac, platformAc, platformRoles, roles } from "./permissions.ts";

/** Browser client. Same origin as the app, so no baseURL. */
export const authClient = createAuthClient({
  plugins: [
    emailOTPClient(),
    passkeyClient(),
    organizationClient({ ac, roles }),
    adminClient({ ac: platformAc, roles: platformRoles }),
  ],
});
