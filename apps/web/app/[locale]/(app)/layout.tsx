import { ticketOf } from "@cpq-platform/services";
import { headers } from "next/headers";
import { ImpersonationProvider } from "@/components/app/impersonation-banner";
import { getAuth } from "@/lib/server/auth";
import { getImpersonation } from "@/lib/server/context";

/**
 * Board Z13: when this session is an operator's support access, whose account it is, why, how and for how long, for
 * the app's frame to show across the top of every page. Nothing to look up otherwise.
 */
export default async function SignedInLayout({ children }: LayoutProps<"/[locale]">) {
  const impersonation = await getImpersonation();
  if (!impersonation) return <ImpersonationProvider value={null}>{children}</ImpersonationProvider>;
  const requestHeaders = await headers();
  const auth = getAuth();
  const [session, organization] = await Promise.all([
    auth.api.getSession({ headers: requestHeaders }),
    auth.api.getFullOrganization({ headers: requestHeaders }),
  ]);
  const user = session?.user;
  // Whole minutes left, never below one while the session lasts.
  const minutesLeft = Math.max(1, Math.ceil((impersonation.expiresAt.getTime() - Date.now()) / 60_000));
  return (
    <ImpersonationProvider
      value={{
        name: user?.name || user?.email || "",
        organization: organization?.name ?? "",
        ticket: ticketOf(impersonation.reason),
        readOnly: impersonation.mode !== "full",
        minutesLeft,
      }}
    >
      {children}
    </ImpersonationProvider>
  );
}
