import { headers } from "next/headers";
import { getTranslations } from "next-intl/server";
import { AppFrame } from "@/components/app/app-frame";
import { getAuth } from "@/lib/server/auth";
import { getServiceContext } from "@/lib/server/context";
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
  const [organization, organizations, session, counts] = await Promise.all([
    auth.api.getFullOrganization({ headers: requestHeaders }),
    auth.api.listOrganizations({ headers: requestHeaders }),
    auth.api.getSession({ headers: requestHeaders }),
    navCounts(ctx),
  ]);
  const name = organization?.name ?? "";
  const workspace = {
    id: ctx.organizationId,
    name,
    mark: initials(name),
    detail: t("members", { count: organization?.members.length ?? 1 }),
  };
  const workspaces = organizations.map((o) => ({ id: o.id, name: o.name, mark: initials(o.name), detail: "" }));
  const user = session?.user;
  return (
    <AppFrame
      workspace={workspace}
      workspaces={workspaces}
      counts={counts}
      user={{
        // A name the person never gave is their email at sign-up: the menu then shows the email once.
        name: user?.name && user.name !== user.email ? user.name : "",
        email: user?.email ?? "",
        initials: initials(user?.name || user?.email || ""),
        role: ctx.role,
        operator: operator((user as { role?: string | null } | undefined)?.role),
      }}
    >
      {children}
    </AppFrame>
  );
}
