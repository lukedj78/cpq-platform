import { operatorRoles } from "@cpq-platform/auth/permissions";
import { platformSettingsService, ticketOf } from "@cpq-platform/services";
import { headers } from "next/headers";
import type { ReactNode } from "react";
import { ImpersonationProvider } from "@/components/app/impersonation-banner";
import { PlatformNoticeProvider } from "@/components/app/platform-notice";
import { MaintenancePage } from "@/components/service/maintenance-page";
import { getAuth } from "@/lib/server/auth";
import { getImpersonation } from "@/lib/server/context";
import { getDb } from "@/lib/server/db";

/**
 * Board Z13: when this session is an operator's support access, whose account it is, why, how and for how long, for
 * the app's frame to show across the top of every page. Board P26: in maintenance a tenant sees board Z5 in place of
 * the app (operators still get in), and the platform's notice runs across the top of every page.
 */
export default async function SignedInLayout({ children }: LayoutProps<"/[locale]">) {
  // The request first: it makes the page dynamic, so the build never reaches the database.
  const requestHeaders = await headers();
  const [impersonation, maintenance] = await Promise.all([
    getImpersonation(),
    platformSettingsService.maintenanceNow(getDb()),
  ]);
  const auth = getAuth();
  if (maintenance.active && !impersonation) {
    const session = await auth.api.getSession({ headers: requestHeaders });
    const roles = (session?.user.role ?? "").split(",");
    if (!roles.some((r) => (operatorRoles as readonly string[]).includes(r))) {
      const general = (await platformSettingsService.publicGeneral(getDb())).values;
      return (
        <MaintenancePage
          productName={general.productName}
          until={maintenance.until}
          timeZone={general.timeZone}
          statusPageUrl={general.statusPageUrl}
          supportEmail={general.supportEmail}
        />
      );
    }
  }
  const framed = (node: ReactNode) => (
    <PlatformNoticeProvider value={maintenance.notice}>{node}</PlatformNoticeProvider>
  );
  if (!impersonation) return framed(<ImpersonationProvider value={null}>{children}</ImpersonationProvider>);
  const [session, organization] = await Promise.all([
    auth.api.getSession({ headers: requestHeaders }),
    auth.api.getFullOrganization({ headers: requestHeaders }),
  ]);
  const user = session?.user;
  // Whole minutes left, never below one while the session lasts.
  const minutesLeft = Math.max(1, Math.ceil((impersonation.expiresAt.getTime() - Date.now()) / 60_000));
  return framed(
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
    </ImpersonationProvider>,
  );
}
