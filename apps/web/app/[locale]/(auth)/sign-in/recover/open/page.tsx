import { AuthShell } from "@/components/auth/auth-shell";
import { OpenLink } from "./_components/open-link";

/** Where the recovery email's link leads (board B9): one button uses it, then board B8 offers a new passkey. */
export default function OpenRecoveryLinkPage() {
  return (
    <AuthShell>
      <OpenLink />
    </AuthShell>
  );
}
