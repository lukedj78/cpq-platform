import {
  aiKeysService,
  brandService,
  can,
  capabilityService,
  notificationService,
  platformSettingsService,
  tenantStanding,
} from "@cpq-platform/services";
import { headers } from "next/headers";
import { getTranslations } from "next-intl/server";
import { AppFrame } from "@/components/app/app-frame";
import { SuspendedPage } from "@/components/service/suspended-page";
import { getAuth } from "@/lib/server/auth";
import { getImpersonation, getServiceContext } from "@/lib/server/context";
import { getDb } from "@/lib/server/db";
import { navCounts } from "@/lib/server/nav";
import { operator } from "@/lib/server/platform";

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase())
    .join("") || "?";

/** Server-side gate for the app area: a session, an active organization and a role, or no page. */
export default async function AppLayout({ children }: LayoutProps<"/[locale]/app">) {
  const ctx = await getServiceContext();
  const requestHeaders = await headers();
  const auth = getAuth();
  const t = await getTranslations("Nav");
  const [organization, organizations, session, counts, brand, unread] = await Promise.all([
    auth.api.getFullOrganization({ headers: requestHeaders }),
    auth.api.listOrganizations({ headers: requestHeaders }),
    auth.api.getSession({ headers: requestHeaders }),
    navCounts(ctx),
    // The organization's brand (C38, F2.13): its colour, typeface, corners and icon, unless it keeps the app plain.
    brandService.of(getDb(), ctx.organizationId),
    notificationService.unread(getDb(), ctx),
  ]);
  const name = organization?.name ?? "";
  // Board Z10: a suspended organization's people see why, not the app. An operator's support access still gets in.
  if ((await tenantStanding(getDb(), ctx.organizationId)).status === "suspended" && !(await getImpersonation())) {
    const general = (await platformSettingsService.publicGeneral(getDb())).values;
    return (
      <SuspendedPage
        productName={general.productName}
        organization={name}
        statusPageUrl={general.statusPageUrl}
        supportEmail={general.supportEmail}
      />
    );
  }
  // Board F1: eve where it runs (EVE_ENABLED, ADR 0006), for a company that has it on, never in support access, and
  // for someone who may change a model (board F1) or configure for a customer (board G9, F4.9), once there is a model to run it on: the platform's
  // (EVE_MODEL) or the organization's own key (C14).
  const impersonated = await getImpersonation();
  const eve =
    process.env.EVE_ENABLED === "1" &&
    !impersonated &&
    (can(ctx, "model:edit") || can(ctx, "quote:create")) &&
    (await capabilityService.enabled(getDb(), ctx.organizationId, "eve")) &&
    (!!process.env.EVE_MODEL ||
      ((await platformSettingsService.aiForApp(getDb())).ownKeys &&
        (await aiKeysService.has(getDb(), ctx.organizationId, "anthropic"))));
  const workspace = {
    id: ctx.organizationId,
    name,
    mark: initials(name),
    icon: brand.app ? brand.icon : null,
    detail: t("members", { count: organization?.members.length ?? 1 }),
  };
  const workspaces = organizations.map((o) => ({ id: o.id, name: o.name, mark: initials(o.name), detail: "" }));
  const user = session?.user;
  return (
    <AppFrame
      workspace={workspace}
      workspaces={workspaces}
      counts={counts}
      brand={brand.app ? brand : null}
      eve={eve}
      unread={unread}
      session={
        session && !impersonated
          ? {
              expiresAt: new Date(session.session.expiresAt).getTime(),
              userId: session.user.id,
              email: session.user.email,
              organizationId: ctx.organizationId,
            }
          : null
      }
      user={{
        // A name the person never gave is their email at sign-up: the menu then shows the email once.
        name: user?.name && user.name !== user.email ? user.name : "",
        email: user?.email ?? "",
        initials: initials(user?.name || user?.email || ""),
        role: ctx.role,
        sells: can(ctx, "quote:read"),
        models: can(ctx, "model:edit"),
        operator: operator((user as { role?: string | null } | undefined)?.role),
      }}
    >
      {children}
    </AppFrame>
  );
}
