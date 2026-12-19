import { passkeyClient } from "@better-auth/passkey/client";
import { emailOTPClient, organizationClient } from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";

/** Browser client. Same origin as the app, so no baseURL. */
export const authClient = createAuthClient({
  plugins: [emailOTPClient(), passkeyClient(), organizationClient()],
});
