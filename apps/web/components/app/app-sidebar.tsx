"use client";

import { authClient } from "@cpq-platform/auth/client";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@cpq-platform/ui/components/sidebar";
import {
  CubeIcon,
  Folder01Icon,
  Home01Icon,
  Invoice01Icon,
  Logout01Icon,
  Settings02Icon,
  UserMultiple02Icon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useTranslations } from "next-intl";
import { Link, usePathname, useRouter } from "@/i18n/navigation";

const items = [
  { href: "/app", key: "home", icon: Home01Icon, exact: true },
  { href: "/app/products", key: "products", icon: CubeIcon, exact: false },
  { href: "/app/configure", key: "configure", icon: Settings02Icon, exact: false },
  { href: "/app/configurations", key: "configurations", icon: Folder01Icon, exact: false },
  { href: "/app/quotes", key: "quotes", icon: Invoice01Icon, exact: false },
  { href: "/app/settings/members", key: "members", icon: UserMultiple02Icon, exact: false },
] as const;

export function AppSidebar({ organization }: { organization: string }) {
  const t = useTranslations("Nav");
  const pathname = usePathname();
  const router = useRouter();
  return (
    <Sidebar>
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" render={<Link href="/onboarding" />}>
              <span className="truncate font-medium">{organization}</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              {items.map((item) => (
                <SidebarMenuItem key={item.href}>
                  <SidebarMenuButton
                    isActive={pathname === item.href || (!item.exact && pathname.startsWith(`${item.href}/`))}
                    render={<Link href={item.href} />}
                  >
                    <HugeiconsIcon icon={item.icon} strokeWidth={2} />
                    <span>{t(item.key)}</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              onClick={async () => {
                await authClient.signOut();
                router.replace("/sign-in");
              }}
            >
              <HugeiconsIcon icon={Logout01Icon} strokeWidth={2} />
              <span>{t("signOut")}</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  );
}
