"use client";

import { authClient } from "@cpq-platform/auth/client";
import { Avatar, AvatarFallback } from "@cpq-platform/ui/components/avatar";
import { Badge } from "@cpq-platform/ui/components/badge";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@cpq-platform/ui/components/breadcrumb";
import { Button } from "@cpq-platform/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@cpq-platform/ui/components/dropdown-menu";
import { Icon, type IconName } from "@cpq-platform/ui/components/icon";
import { Kbd } from "@cpq-platform/ui/components/kbd";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarRail,
  SidebarTrigger,
  sidebarMenuButtonProps,
} from "@cpq-platform/ui/components/sidebar";
import { useTranslations } from "next-intl";
import { Fragment, type ReactNode, useId } from "react";
import { Link, usePathname, useRouter } from "@/i18n/navigation";

/**
 * The app's frame, from ui-agent's sidebar-hr-01 block and wireframe D1: the organization and the others to switch
 * to, the sections in four groups with their counts, eve's activity at the foot; the header with the trail, search,
 * "Ask eve", notifications and the account menu. Sections that aren't built yet keep their place, disabled.
 */

type Workspace = { id: string; name: string; detail: string; mark: string };
type Counts = Partial<Record<"products" | "configurations" | "quotes", number>>;

type Section = { key: string; icon: IconName; href?: string; count?: keyof Counts; exact?: boolean };
type Group = { key: string; items: Section[] };

const groups: Group[] = [
  { key: "", items: [{ key: "home", icon: "house", href: "/app", exact: true }] },
  {
    key: "catalog",
    items: [
      { key: "products", icon: "package", href: "/app/products", count: "products" },
      { key: "dataTables", icon: "table" },
      { key: "priceLists", icon: "receipt" },
    ],
  },
  {
    key: "sales",
    items: [
      { key: "configure", icon: "sliders-horizontal", href: "/app/configure" },
      { key: "configurations", icon: "folder", href: "/app/configurations", count: "configurations" },
      { key: "quotes", icon: "file-text", href: "/app/quotes", count: "quotes" },
      { key: "customers", icon: "users" },
      { key: "siteRequests", icon: "inbox" },
    ],
  },
  { key: "governance", items: [{ key: "reviews", icon: "shield-check" }] },
  { key: "organization", items: [{ key: "settings", icon: "settings", href: "/app/settings/members" }] },
];

function isActive(pathname: string, item: Section) {
  if (!item.href) return false;
  if (item.exact) return pathname === item.href;
  const base = item.href === "/app/settings/members" ? "/app/settings" : item.href;
  return pathname === base || pathname.startsWith(`${base}/`);
}

function TwoLines({
  title,
  subtitle,
  said,
  subtitleId,
}: {
  title: string;
  subtitle: string;
  said?: string;
  subtitleId?: string;
}) {
  return (
    <span className="grid min-w-0 flex-1 text-start leading-tight">
      <strong className="truncate font-label">
        {said ? <span className="sr-only">{said} </span> : null}
        {title}
      </strong>
      <small id={subtitleId} className="truncate text-caption text-muted-foreground">
        {subtitle}
      </small>
    </span>
  );
}

function Mark({ mark }: { mark: string }) {
  return (
    <Avatar shape="square" tone="tint" aria-hidden="true">
      <AvatarFallback>{mark}</AvatarFallback>
    </Avatar>
  );
}

function WorkspaceSwitcher({ workspace, workspaces }: { workspace: Workspace; workspaces: Workspace[] }) {
  const t = useTranslations("Nav");
  const router = useRouter();
  const detailId = useId();
  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu presentation="auto">
          <DropdownMenuTrigger variant={null} aria-describedby={detailId} {...sidebarMenuButtonProps({ size: "lg" })}>
            <Mark mark={workspace.mark} />
            <TwoLines title={workspace.name} subtitle={workspace.detail} said={t("switch")} subtitleId={detailId} />
            <Icon name="chevrons-up-down" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" side="right" className="w-auto">
            <DropdownMenuGroup>
              <DropdownMenuLabel>{t("organizations")}</DropdownMenuLabel>
              <DropdownMenuRadioGroup
                value={workspace.id}
                onValueChange={async (next) => {
                  if (typeof next !== "string" || next === workspace.id) return;
                  await authClient.organization.setActive({ organizationId: next });
                  router.replace("/app");
                  router.refresh();
                }}
              >
                {workspaces.map((option) => (
                  <DropdownMenuRadioItem key={option.id} value={option.id} closeOnSelect>
                    {option.name}
                  </DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => router.push("/onboarding")}>{t("newOrganization")}</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}

function AccountMenu({ user }: { user: { name: string; email: string; initials: string } }) {
  const t = useTranslations("Nav");
  const router = useRouter();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant="ghost" size="icon" shape="circle" aria-label={t("account")} />}>
        <Avatar size="sm" aria-hidden="true">
          <AvatarFallback>{user.initials}</AvatarFallback>
        </Avatar>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuGroup>
          <DropdownMenuLabel>
            <TwoLines title={user.name} subtitle={user.email} />
          </DropdownMenuLabel>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onClick={async () => {
            await authClient.signOut();
            router.replace("/sign-in");
          }}
        >
          <Icon name="log-out" />
          {t("signOut")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function AppFrame({
  workspace,
  workspaces,
  counts,
  user,
  children,
}: {
  workspace: Workspace;
  workspaces: Workspace[];
  counts: Counts;
  user: { name: string; email: string; initials: string };
  children: ReactNode;
}) {
  const t = useTranslations("Nav");
  const pathname = usePathname();
  const current = groups
    .flatMap((g) => g.items.map((item) => ({ group: g.key, item })))
    .find(({ item }) => isActive(pathname, item));
  const trail = current
    ? [current.group ? t(current.group) : null, t(current.item.key)].filter((x): x is string => !!x)
    : [];
  return (
    <SidebarProvider aria-label={t("label")} defaultWidth={240}>
      <Sidebar variant="inset" collapsible="icon" aria-label={t("label")}>
        <SidebarHeader>
          <WorkspaceSwitcher workspace={workspace} workspaces={workspaces} />
        </SidebarHeader>
        <SidebarContent>
          {groups.map((group) => (
            <SidebarGroup key={group.key || "start"}>
              {group.key ? <SidebarGroupLabel>{t(group.key)}</SidebarGroupLabel> : null}
              <SidebarGroupContent>
                <SidebarMenu>
                  {group.items.map((item) => {
                    const count = item.count ? counts[item.count] : undefined;
                    return (
                      <SidebarMenuItem key={item.key}>
                        {item.href ? (
                          <SidebarMenuButton
                            isActive={isActive(pathname, item)}
                            tooltip={t(item.key)}
                            render={<Link href={item.href} />}
                          >
                            <Icon name={item.icon} />
                            <span>{t(item.key)}</span>
                          </SidebarMenuButton>
                        ) : (
                          <SidebarMenuButton aria-disabled tooltip={t("soon")}>
                            <Icon name={item.icon} />
                            <span>{t(item.key)}</span>
                          </SidebarMenuButton>
                        )}
                        {count ? <SidebarMenuBadge>{count}</SidebarMenuBadge> : null}
                      </SidebarMenuItem>
                    );
                  })}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          ))}
        </SidebarContent>
        <SidebarFooter>
          <SidebarMenu>
            <SidebarMenuItem>
              <SidebarMenuButton aria-disabled tooltip={t("soon")}>
                <Icon name="sparkles" />
                <span>{t("eveActivity")}</span>
              </SidebarMenuButton>
              <SidebarMenuBadge>
                <Badge variant="outline">{t("soon")}</Badge>
              </SidebarMenuBadge>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarFooter>
        <SidebarRail />
      </Sidebar>
      <SidebarInset className="min-h-0">
        <header className="sticky top-0 z-10 flex min-h-14 items-center gap-2 border-b border-border-muted bg-background px-4">
          <SidebarTrigger size="icon" aria-label={t("toggle")}>
            <Icon name="panel-left" className="max-md:hidden" />
            <Icon name="menu" className="md:hidden" />
          </SidebarTrigger>
          <Breadcrumb className="max-md:hidden">
            <BreadcrumbList>
              {trail.map((crumb, index) => (
                <Fragment key={crumb}>
                  {index > 0 ? (
                    <BreadcrumbSeparator>
                      <Icon name="chevron-right" />
                    </BreadcrumbSeparator>
                  ) : null}
                  <BreadcrumbItem>
                    {index === trail.length - 1 ? <BreadcrumbPage>{crumb}</BreadcrumbPage> : crumb}
                  </BreadcrumbItem>
                </Fragment>
              ))}
            </BreadcrumbList>
          </Breadcrumb>
          <span className="ms-auto inline-flex items-center gap-2">
            <Button variant="outline" size="sm" disabled className="max-md:hidden" title={t("soon")}>
              <Icon name="search" />
              <span className="text-muted-foreground">{t("search")}</span>
              <Kbd>⌘K</Kbd>
            </Button>
            <Button variant="brand-soft" size="sm" disabled title={t("soon")}>
              <Icon name="sparkles" />
              {t("askEve")}
            </Button>
            <Button variant="outline" size="icon-sm" disabled aria-label={t("notifications")} title={t("soon")}>
              <Icon name="bell" />
            </Button>
            <AccountMenu user={user} />
          </span>
        </header>
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">{children}</div>
      </SidebarInset>
    </SidebarProvider>
  );
}

export type { Counts, Workspace };
export { AppFrame };
