"use client";

import { authClient } from "@cpq-platform/auth/client";
import { Avatar, AvatarFallback } from "@cpq-platform/ui/components/avatar";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@cpq-platform/ui/components/breadcrumb";
import { Button } from "@cpq-platform/ui/components/button";
import { buttonClass } from "@cpq-platform/ui/components/button-variants";
import { Card } from "@cpq-platform/ui/components/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@cpq-platform/ui/components/dropdown-menu";
import { Icon, type IconName } from "@cpq-platform/ui/components/icon";
import { Kbd } from "@cpq-platform/ui/components/kbd";
import { Separator } from "@cpq-platform/ui/components/separator";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
} from "@cpq-platform/ui/components/sidebar";
import { useTranslations } from "next-intl";
import { createContext, Fragment, type ReactNode, useContext, useEffect, useState } from "react";
import { Link, usePathname, useRouter } from "@/i18n/navigation";

/**
 * The platform console's frame (wireframes P): its own dark sidebar, so an operator always knows they are not inside
 * a tenant, with the operator-mode note at its foot; the same top bar as the app. Sections not built yet keep their
 * place, disabled.
 */

type Section = { key: string; icon: IconName; href?: string };

const sections: Section[] = [
  { key: "tenants", icon: "landmark", href: "/platform/tenants" },
  { key: "users", icon: "users", href: "/platform/users" },
  { key: "packs", icon: "package", href: "/platform/packs" },
  { key: "support", icon: "user", href: "/platform/support" },
  { key: "aiEval", icon: "bot" },
  { key: "email", icon: "mail", href: "/platform/email" },
  { key: "audit", icon: "rows-3", href: "/platform/audit" },
  { key: "operators", icon: "user-check", href: "/platform/operators" },
  { key: "roles", icon: "shield-check", href: "/platform/roles" },
  { key: "status", icon: "chart-column" },
  { key: "plans", icon: "credit-card" },
  { key: "usage", icon: "chart-line" },
  { key: "deployments", icon: "database" },
  { key: "settings", icon: "settings", href: "/platform/settings" },
];

/** A page below a section (a person): its crumb on a computer; on a phone its title, a detail and the way back. */
type PageTitle = {
  /** After the section's name; several for a page deeper down (P28: Biciclette › Validazione). */
  crumb: string | string[];
  title: string;
  detail?: string;
  back: string;
  /** The section's name in the trail, when the page shortens it (P28: "Pacchetti"). */
  section?: string;
};

const PageTitleContext = createContext<(title: PageTitle | null) => void>(() => {});

/** Names the current page in the console's header, for as long as the page is shown. */
export function ConsolePage({ crumb, title, detail, back, section }: PageTitle) {
  const set = useContext(PageTitleContext);
  // An array changes identity on every render: it is compared by value.
  const crumbs = JSON.stringify(crumb);
  useEffect(() => {
    set({ crumb: JSON.parse(crumbs) as string[], title, detail, back, section });
    return () => set(null);
  }, [set, crumbs, title, detail, back, section]);
  return null;
}

const isActive = (pathname: string, s: Section) =>
  !!s.href && (pathname === s.href || pathname.startsWith(`${s.href}/`));

type Operator = { name: string; email: string; initials: string; role: string };

/** The console's account menu: who is signed in (the email once when they gave no name), their platform role, the way back to the app. */
function AccountMenu({ user }: { user: Operator }) {
  const t = useTranslations("Nav");
  const roles = useTranslations("PlatformRoles");
  const router = useRouter();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant="ghost" size="icon" shape="circle" aria-label={t("account")} />}>
        <Avatar tone="ink" aria-hidden="true">
          <AvatarFallback>{user.initials}</AvatarFallback>
        </Avatar>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuGroup>
          <DropdownMenuLabel variant="identity">
            <Avatar tone="ink" aria-hidden="true">
              <AvatarFallback>{user.initials}</AvatarFallback>
            </Avatar>
            <span className="grid min-w-0 leading-tight">
              <strong className="truncate text-label font-semibold text-foreground">{user.name || user.email}</strong>
              <small className="truncate text-caption text-muted-foreground">
                {user.name ? user.email : roles(user.role)}
              </small>
            </span>
          </DropdownMenuLabel>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={() => router.push("/app")}>
          <Icon name="arrow-left" />
          {t("backToApp")}
        </DropdownMenuItem>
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

export function ConsoleFrame({ user, children }: { user: Operator; children: ReactNode }) {
  const t = useTranslations("Console");
  const nav = useTranslations("Nav");
  const pathname = usePathname();
  const current = sections.find((s) => isActive(pathname, s));
  const [page, setPage] = useState<PageTitle | null>(null);
  const trail = [
    t("title"),
    ...(current ? [page?.section ?? t(current.key)] : []),
    ...(page ? [page.crumb].flat() : []),
  ];
  return (
    <PageTitleContext.Provider value={setPage}>
      <SidebarProvider aria-label={t("label")} defaultWidth={232} surface="console" cookie={false}>
        <Sidebar variant="inset" collapsible="offcanvas" aria-label={t("label")} className="dark">
          <SidebarHeader>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton size="lg" render={<Link href="/platform" />}>
                  <Avatar size="brand" shape="square" tone="primary" aria-hidden="true">
                    <AvatarFallback>[N]</AvatarFallback>
                  </Avatar>
                  <span className="grid min-w-0 flex-1 text-start leading-tight">
                    <strong className="truncate text-label font-semibold">{t("title")}</strong>
                    <small className="truncate text-caption text-muted-foreground">{t("subtitle")}</small>
                  </span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarHeader>
          <SidebarContent>
            <SidebarMenu>
              {sections.map((s) => (
                <SidebarMenuItem key={s.key}>
                  {s.href ? (
                    <SidebarMenuButton isActive={isActive(pathname, s)} render={<Link href={s.href} />}>
                      <Icon name={s.icon} />
                      <span>{t(s.key)}</span>
                    </SidebarMenuButton>
                  ) : (
                    <SidebarMenuButton aria-disabled tooltip={nav("soon")}>
                      <Icon name={s.icon} />
                      <span>{t(s.key)}</span>
                    </SidebarMenuButton>
                  )}
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarContent>
          <SidebarFooter>
            <Card variant="filled" padding="note">
              <p className="text-caption leading-normal text-muted-foreground">{t("operatorNote")}</p>
            </Card>
          </SidebarFooter>
        </Sidebar>
        <SidebarInset className="min-h-0">
          <header className="sticky top-0 z-10 flex min-h-16 items-center gap-3 border-b border-border bg-background px-5 max-md:min-h-15.25 max-md:gap-1.5 max-md:ps-1 max-md:pe-2">
            <SidebarTrigger variant="ghost" size="icon" aria-label={nav("toggle")} className="max-md:hidden">
              <Icon name="panel-left" />
            </SidebarTrigger>
            {page ? (
              <Link
                href={page.back}
                aria-label={nav("back")}
                className={buttonClass({ variant: "ghost", size: "touch", className: "md:hidden" })}
              >
                <Icon name="chevron-left" />
              </Link>
            ) : (
              <SidebarTrigger variant="ghost" size="touch" aria-label={nav("toggle")} className="md:hidden">
                <Icon name="menu" />
              </SidebarTrigger>
            )}
            <span className="grid min-w-0 flex-1 leading-tight md:hidden">
              <span className="truncate text-body-lg font-semibold">{page?.title ?? trail.at(-1)}</span>
              <small className="truncate text-caption text-muted-foreground">{page ? page.detail : t("title")}</small>
            </span>
            <Separator orientation="vertical" className="h-5 data-[orientation=vertical]:self-center max-md:hidden" />
            <Breadcrumb className="min-w-0 flex-1 max-md:hidden">
              <BreadcrumbList variant="title">
                {trail.map((crumb, index) => (
                  <Fragment key={crumb}>
                    {index > 0 ? <BreadcrumbSeparator>/</BreadcrumbSeparator> : null}
                    <BreadcrumbItem>
                      {index === trail.length - 1 ? <BreadcrumbPage>{crumb}</BreadcrumbPage> : crumb}
                    </BreadcrumbItem>
                  </Fragment>
                ))}
              </BreadcrumbList>
            </Breadcrumb>
            <span className="ms-auto inline-flex items-center gap-3">
              <Button
                variant="launcher"
                size="field"
                aria-disabled
                title={nav("soon")}
                className="w-65 justify-start max-md:hidden"
              >
                <Icon name="search" />
                <span className="flex-1 text-start font-regular text-muted-foreground">{nav("search")}</span>
                <Kbd>⌘K</Kbd>
              </Button>
              <Button variant="ai" aria-disabled title={nav("soon")} className="max-md:hidden">
                <Icon name="sparkles" />
                {nav("askEve")}
              </Button>
              <Button
                variant="ai"
                size="touch"
                aria-disabled
                aria-label={nav("askEve")}
                title={nav("soon")}
                className="md:hidden"
              >
                <Icon name="sparkles" />
              </Button>
              <Button
                variant="launcher"
                size="icon"
                aria-disabled
                aria-label={nav("notifications")}
                title={nav("soon")}
                className="max-md:hidden"
              >
                <Icon name="bell" />
              </Button>
              <span className="max-md:hidden">
                <AccountMenu user={user} />
              </span>
            </span>
          </header>
          <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">{children}</div>
        </SidebarInset>
      </SidebarProvider>
    </PageTitleContext.Provider>
  );
}
