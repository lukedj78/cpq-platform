import { SidebarInset, SidebarProvider, SidebarTrigger } from "@cpq-platform/ui/components/sidebar";
import { headers } from "next/headers";
import { AppSidebar } from "@/components/app/app-sidebar";
import { getAuth } from "@/lib/server/auth";
import { getServiceContext } from "@/lib/server/context";

/** Server-side gate for the app area: a session, an active organization and a role, or no page. */
export default async function AppLayout({ children }: LayoutProps<"/[locale]/app">) {
  await getServiceContext();
  const organization = await getAuth().api.getFullOrganization({ headers: await headers() });
  return (
    <SidebarProvider>
      <AppSidebar organization={organization?.name ?? ""} />
      <SidebarInset>
        <header className="flex h-12 items-center px-3 md:hidden">
          <SidebarTrigger />
        </header>
        {children}
      </SidebarInset>
    </SidebarProvider>
  );
}
