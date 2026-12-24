"use client";

import { authClient } from "@cpq-platform/auth/client";
import { Avatar, AvatarFallback, AvatarImage } from "@cpq-platform/ui/components/avatar";
import { Badge } from "@cpq-platform/ui/components/badge";
import { type Brand, BrandScope } from "@cpq-platform/ui/components/brand-scope";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@cpq-platform/ui/components/breadcrumb";
import { Button } from "@cpq-platform/ui/components/button";
import { buttonClass } from "@cpq-platform/ui/components/button-variants";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@cpq-platform/ui/components/dropdown-menu";
import { Icon, type IconName } from "@cpq-platform/ui/components/icon";
import { Kbd } from "@cpq-platform/ui/components/kbd";
import { Separator } from "@cpq-platform/ui/components/separator";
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
import { useLocale, useTranslations } from "next-intl";
import { useTheme } from "next-themes";
import { createContext, Fragment, type ReactNode, useContext, useEffect, useId, useState } from "react";
import { Link, usePathname, useRouter } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { useShortcut } from "@/lib/use-shortcut";
import { CommandPalette, type Place } from "./command-palette";
import { EveContext, EvePanel, useEveFrame } from "./eve-panel";
import { ImpersonationBanner, useImpersonation } from "./impersonation-banner";
import { NotificationBell } from "./notifications";
import { PlatformNoticeBanner, usePlatformNotice } from "./platform-notice";
import { SessionExpired, type SessionInfo } from "./session-expired";
import { ShortcutsDialog } from "./shortcuts-dialog";

/**
 * The app's frame, from ui-agent's sidebar-hr-01 block and wireframe D1: the organization and the others to switch
 * to, the sections in four groups with their counts, eve's activity at the foot; the header with the trail, search,
 * "Ask eve", notifications and the account menu. Sections that aren't built yet keep their place, disabled.
 */

type Workspace = { id: string; name: string; detail: string; mark: string; icon?: string | null };
type Counts = Partial<
  Record<
    | "configurators"
    | "products"
    | "dataTables"
    | "configurations"
    | "quotes"
    | "customers"
    | "siteRequests"
    | "reviews"
    | "eveAwaiting",
    number
  >
>;

type Section = {
  key: string;
  icon: IconName;
  href?: string;
  count?: keyof Counts;
  exact?: boolean;
  sells?: true;
  /** On a phone, the page's name when it is not the section's (board F9: «Attività di eve», trail «eve / Attività»). */
  title?: string;
};
/** `sells`: only for who may read quotes. `trail: false`: the group's name stays out of the header's trail (board C2: "Impostazioni / Membri"). */
type Group = { key: string; items: Section[]; trail?: false };

const groups: Group[] = [
  { key: "", items: [{ key: "home", icon: "house", href: "/app", exact: true }] },
  {
    key: "catalog",
    items: [
      { key: "configurators", icon: "dashboard-square", href: "/app/configurators", count: "configurators" },
      { key: "products", icon: "package", href: "/app/products", count: "products" },
      { key: "dataTables", icon: "table", href: "/app/tables", count: "dataTables" },
      { key: "priceLists", icon: "receipt", href: "/app/price-lists" },
    ],
  },
  {
    key: "sales",
    items: [
      { key: "configure", icon: "sliders-horizontal", href: "/app/configure" },
      { key: "configurations", icon: "list", href: "/app/configurations", count: "configurations", sells: true },
      { key: "quotes", icon: "file-text", href: "/app/quotes", count: "quotes", sells: true },
      { key: "customers", icon: "users", href: "/app/customers", count: "customers" },
      { key: "siteRequests", icon: "inbox", href: "/app/requests", count: "siteRequests", sells: true },
    ],
  },
  { key: "governance", items: [{ key: "reviews", icon: "shield-check", href: "/app/reviews", count: "reviews" }] },
  {
    key: "organization",
    trail: false,
    items: [{ key: "settings", icon: "settings", href: "/app/settings/members" }],
  },
];

/** Board F9: eve's work, at the menu's foot rather than in a group; its trail is «eve / Attività». */
const eveSection: Section = { key: "eveActivityCrumb", icon: "sparkles", href: "/app/eve", title: "eveActivity" };
const eveGroup: Group = { key: "eve", items: [eveSection] };

/**
 * The frame is a person's (ADR 0019): an agent on the configurator's page never sees or reaches the menu, the
 * organization or the account, the menus they open included.
 */
const noAgent = { "data-agent-hidden": "" };

/** A step of the trail; with `href` it leads back to its page. */
type Crumb = string | { label: string; href: string };

const asCrumb = (c: Crumb) => (typeof c === "string" ? { label: c, href: undefined } : c);

/** A page below a section (a product): its crumb on a computer; on a phone its title, a detail and the way back. */
type PageTitle = {
  crumb?: Crumb | Crumb[] | undefined;
  title: string;
  detail?: string;
  /** Without it the phone keeps the menu (a page the role does not open, board Z3). */
  back?: string | undefined;
  /** On a phone, what the way back does in place of leaving for `back` (the configurator's step before). */
  onBack?: (() => void) | undefined;
  /** The page's own control in the header, after the trail, on a computer (G2's guided / compact switch). */
  tools?: ReactNode;
  /** The page needs the whole width (the model's map, D3): the app's menu, once closed, leaves no rail of icons. */
  wide?: boolean;
};

const PageTitleContext = createContext<(title: PageTitle | null) => void>(() => {});

/** Names the current page in the frame's header, for as long as the page is shown. */
function FramePage({ crumb = [], title, detail, back, onBack, tools, wide }: PageTitle) {
  const set = useContext(PageTitleContext);
  // A list of crumbs is compared by its words, so a new array with the same crumbs does not set it again.
  const crumbs = JSON.stringify([crumb].flat());
  useEffect(() => {
    set({ crumb: JSON.parse(crumbs) as Crumb[], title, detail, back, onBack, tools, wide });
    return () => set(null);
  }, [set, crumbs, title, detail, back, onBack, tools, wide]);
  return null;
}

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
      <strong className="truncate text-label font-semibold">
        {said ? <span className="sr-only">{said} </span> : null}
        {title}
      </strong>
      <small id={subtitleId} className="truncate text-caption text-muted-foreground">
        {subtitle}
      </small>
    </span>
  );
}

/** The organization's initials, or the square icon of its brand (C38) when it gave one. */
function Mark({ mark, icon }: { mark: string; icon?: string | null }) {
  return (
    <Avatar size="brand" shape="square" tone="ink" aria-hidden="true">
      {icon ? <AvatarImage src={icon} alt="" /> : null}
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
          <DropdownMenuTrigger
            {...noAgent}
            variant={null}
            aria-describedby={detailId}
            {...sidebarMenuButtonProps({ size: "lg" })}
          >
            <Mark mark={workspace.mark} icon={workspace.icon} />
            <TwoLines title={workspace.name} subtitle={workspace.detail} said={t("switch")} subtitleId={detailId} />
            <Icon name="chevron-down" />
          </DropdownMenuTrigger>
          <DropdownMenuContent {...noAgent} align="start" side="right" className="w-auto">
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

type User = {
  name: string;
  email: string;
  initials: string;
  role: string;
  sells: boolean;
  /** May change models: sees eve's work (board F9). */
  models?: boolean;
  operator: boolean;
};

/**
 * The account menu: who is signed in (the email once when they gave no name), their role in the organization,
 * then the organization's settings, the theme, the language, the platform console for an operator, and sign-out.
 */
function AccountMenu({ user, organization }: { user: User; organization: string }) {
  const t = useTranslations("Nav");
  const roles = useTranslations("Roles");
  const router = useRouter();
  const pathname = usePathname();
  const locale = useLocale();
  const { theme, setTheme } = useTheme();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant="ghost" size="icon" shape="circle" aria-label={t("account")} />}>
        <Avatar tone="ink" aria-hidden="true">
          <AvatarFallback>{user.initials}</AvatarFallback>
        </Avatar>
      </DropdownMenuTrigger>
      <DropdownMenuContent {...noAgent} align="end" className="w-64">
        <DropdownMenuGroup>
          <DropdownMenuLabel variant="identity">
            <Avatar tone="ink" aria-hidden="true">
              <AvatarFallback>{user.initials}</AvatarFallback>
            </Avatar>
            <TwoLines
              title={user.name || user.email}
              subtitle={user.name ? user.email : t("roleIn", { role: roles(user.role), organization })}
            />
          </DropdownMenuLabel>
          {user.name ? (
            <DropdownMenuLabel inset>{t("roleIn", { role: roles(user.role), organization })}</DropdownMenuLabel>
          ) : null}
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={() => router.push("/app/profile")}>
          <Icon name="user" />
          {t("profile")}
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => router.push("/app/profile/notifications")}>
          <Icon name="bell" />
          {t("notifications")}
        </DropdownMenuItem>
        <DropdownMenuItem
          onClick={() =>
            router.push(user.role === "owner" || user.role === "admin" ? "/app/settings" : "/app/settings/members")
          }
        >
          <Icon name="settings" />
          {t("organizationSettings")}
        </DropdownMenuItem>
        <DropdownMenuSub>
          <DropdownMenuSubTrigger>
            <Icon name="contrast" />
            {t("theme")}
          </DropdownMenuSubTrigger>
          <DropdownMenuSubContent {...noAgent}>
            <DropdownMenuRadioGroup value={theme ?? "light"} onValueChange={(next) => setTheme(String(next))}>
              <DropdownMenuRadioItem value="light">{t("themeLight")}</DropdownMenuRadioItem>
              <DropdownMenuRadioItem value="dark">{t("themeDark")}</DropdownMenuRadioItem>
              <DropdownMenuRadioItem value="system">{t("themeSystem")}</DropdownMenuRadioItem>
            </DropdownMenuRadioGroup>
          </DropdownMenuSubContent>
        </DropdownMenuSub>
        <DropdownMenuSub>
          <DropdownMenuSubTrigger>
            <Icon name="globe" />
            {t("language")}
          </DropdownMenuSubTrigger>
          <DropdownMenuSubContent {...noAgent}>
            <DropdownMenuRadioGroup
              value={locale}
              onValueChange={(next) => {
                if (typeof next === "string" && next !== locale) router.replace(pathname, { locale: next });
              }}
            >
              {routing.locales.map((l) => (
                <DropdownMenuRadioItem key={l} value={l} lang={l}>
                  {t(`locales.${l}`)}
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
          </DropdownMenuSubContent>
        </DropdownMenuSub>
        {user.operator ? (
          <DropdownMenuItem onClick={() => router.push("/platform")}>
            <Icon name="terminal" />
            {t("platformConsole")}
          </DropdownMenuItem>
        ) : null}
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
  brand,
  eve = false,
  unread = 0,
  session = null,
  children,
}: {
  workspace: Workspace;
  workspaces: Workspace[];
  counts: Counts;
  user: User;
  /** The organization's brand (C38, F2.13), or null when it keeps the app in the platform's look. */
  brand?: Brand | null;
  /** Board Z9: when the session ends, or null in an operator's support access, which ends on its own page. */
  session?: SessionInfo | null;
  /** Board F1: eve's panel, for a person of a company that has eve on, where eve runs (F4.12). */
  eve?: boolean;
  /** Board C21: how many notices the person has not read. */
  unread?: number;
  children: ReactNode;
}) {
  const t = useTranslations("Nav");
  const { frame: eveFrame, topic: eveTopic, asked: askedEve, close: closeEve } = useEveFrame(eve);
  const pathname = usePathname();
  // Boards C23 and C31: the palette, and the keys that open it, eve and their own list.
  const [palette, setPalette] = useState(false);
  const [keys, setKeys] = useState(false);
  useShortcut("mod+k", () => setPalette((open) => !open), { always: true, enabled: !keys });
  useShortcut("mod+j", eveFrame.toggle, { enabled: eve });
  useShortcut("?", () => setKeys(true));
  const places: Place[] = groups
    .flatMap((g) => g.items)
    .flatMap((i) => (i.href && (!i.sells || user.sells) ? [{ label: t(i.key), icon: i.icon, href: i.href }] : []));
  // Board Z13: an operator's support access, shown across the top of every page.
  const impersonation = useImpersonation();
  const notice = usePlatformNotice();
  const current = [...groups, eveGroup]
    .flatMap((g) => g.items.map((item) => ({ group: g.trail === false ? "" : g.key, item })))
    .find(({ item }) => isActive(pathname, item));
  const [page, setPage] = useState<PageTitle | null>(null);
  const below = [page?.crumb ?? []].flat();
  const section = current ? t(current.item.key) : "";
  const trail = current
    ? [
        ...(current.group && !page?.wide ? [t(current.group)] : []),
        // From a page below it, the section's name leads back to its list.
        below.length && current.item.href ? { label: section, href: current.item.href } : section,
        ...below,
      ].map(asCrumb)
    : below.map(asCrumb);
  // The brand's own editor stays in the platform's look, so a brand never hides the controls that change it: its
  // previews show the brand instead (board C38).
  const branded = brand && !pathname.startsWith("/app/settings/brand") ? brand : null;
  const frame = (
    <EveContext value={eveFrame}>
      <PageTitleContext.Provider value={setPage}>
        {session ? <SessionExpired session={session} /> : null}
        <div {...noAgent} className="contents">
          <CommandPalette
            open={palette}
            onOpenChange={setPalette}
            places={places}
            edits={user.models ?? false}
            sells={user.sells}
            onShortcuts={() => setKeys(true)}
            askEve={eve ? eveFrame.ask : null}
          />
          <ShortcutsDialog open={keys} onOpenChange={setKeys} />
        </div>
        {impersonation ? (
          <div {...noAgent} className="contents">
            <ImpersonationBanner {...impersonation} />
          </div>
        ) : notice ? (
          <PlatformNoticeBanner message={notice} />
        ) : null}
        <SidebarProvider
          aria-label={t("label")}
          defaultWidth={232}
          under={impersonation || notice ? "banner" : undefined}
        >
          <Sidebar {...noAgent} variant="inset" collapsible={page?.wide ? "offcanvas" : "icon"} aria-label={t("label")}>
            <SidebarHeader {...noAgent}>
              <WorkspaceSwitcher workspace={workspace} workspaces={workspaces} />
            </SidebarHeader>
            <SidebarContent {...noAgent}>
              {groups.map((group) => (
                <SidebarGroup key={group.key || "start"}>
                  {group.key ? <SidebarGroupLabel>{t(group.key)}</SidebarGroupLabel> : null}
                  <SidebarGroupContent>
                    <SidebarMenu>
                      {group.items.map((item) => {
                        if (item.sells && !user.sells) return null;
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
            <SidebarFooter {...noAgent}>
              <SidebarMenu>
                {/* On a phone the header has no search, no bell and no account: the menu leads to them. */}
                <SidebarMenuItem className="md:hidden">
                  <SidebarMenuButton isActive={pathname === "/app/search"} render={<Link href="/app/search" />}>
                    <Icon name="search" />
                    <span>{t("find")}</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
                {(
                  [
                    ["notifications", "bell", "/app/notifications"],
                    ["profile", "user", "/app/profile"],
                  ] as const
                ).map(([key, icon, href]) => (
                  <SidebarMenuItem key={key} className="md:hidden">
                    <SidebarMenuButton isActive={pathname === href} render={<Link href={href} />}>
                      <Icon name={icon} />
                      <span>{t(key)}</span>
                    </SidebarMenuButton>
                    {key === "notifications" && unread ? <SidebarMenuBadge>{unread}</SidebarMenuBadge> : null}
                  </SidebarMenuItem>
                ))}
                <SidebarMenuItem>
                  {user.models ? (
                    // Board F9: eve's work, with what waits for a person.
                    <SidebarMenuButton
                      variant="outline"
                      size="card"
                      isActive={isActive(pathname, eveSection)}
                      tooltip={t("eveActivity")}
                      render={<Link href="/app/eve" />}
                    >
                      <Icon name="sparkles" />
                      <span>{t("eveActivity")}</span>
                      {counts.eveAwaiting ? (
                        <Badge variant="ai">{t("eveAwaiting", { count: counts.eveAwaiting })}</Badge>
                      ) : null}
                    </SidebarMenuButton>
                  ) : (
                    <SidebarMenuButton variant="outline" size="card" aria-disabled tooltip={t("soon")}>
                      <Icon name="sparkles" />
                      <span>{t("eveActivity")}</span>
                      <Badge variant="ai">{t("soon")}</Badge>
                    </SidebarMenuButton>
                  )}
                </SidebarMenuItem>
              </SidebarMenu>
            </SidebarFooter>
            <SidebarRail />
          </Sidebar>
          <SidebarInset className="min-h-0">
            {/* The boards' top bar: 64px on a computer; on a phone 60px with the menu, the page's name and eve. */}
            <header
              {...noAgent}
              className="sticky top-0 z-10 flex min-h-16 items-center gap-3 border-b border-border bg-background px-5 max-md:min-h-15.25 max-md:gap-1.5 max-md:ps-1 max-md:pe-2"
            >
              <SidebarTrigger variant="ghost" size="icon" aria-label={t("toggle")} className="max-md:hidden">
                <Icon name="panel-left" />
              </SidebarTrigger>
              {page?.onBack ? (
                <Button variant="ghost" size="touch" aria-label={t("back")} className="md:hidden" onClick={page.onBack}>
                  <Icon name="chevron-left" />
                </Button>
              ) : page?.back ? (
                <Link
                  href={page.back}
                  aria-label={t("back")}
                  className={buttonClass({ variant: "ghost", size: "touch", className: "md:hidden" })}
                >
                  <Icon name="chevron-left" />
                </Link>
              ) : (
                <SidebarTrigger variant="ghost" size="touch" aria-label={t("toggle")} className="md:hidden">
                  <Icon name="menu" />
                </SidebarTrigger>
              )}
              <span className="grid min-w-0 flex-1 leading-tight md:hidden">
                <span className="truncate text-body-lg font-semibold">
                  {page?.title ?? (current?.item.title ? t(current.item.title) : trail.at(-1)?.label)}
                </span>
                {page?.detail ? (
                  <small className="truncate text-caption text-muted-foreground">{page.detail}</small>
                ) : null}
              </span>
              <Separator orientation="vertical" className="h-5 data-[orientation=vertical]:self-center max-md:hidden" />
              <Breadcrumb className="min-w-0 flex-1 overflow-hidden max-md:hidden">
                <BreadcrumbList variant="title">
                  {trail.map((crumb, index) => (
                    <Fragment key={crumb.label}>
                      {index > 0 ? <BreadcrumbSeparator>/</BreadcrumbSeparator> : null}
                      <BreadcrumbItem>
                        {index === trail.length - 1 ? (
                          <BreadcrumbPage>{crumb.label}</BreadcrumbPage>
                        ) : crumb.href ? (
                          <BreadcrumbLink render={<Link href={crumb.href} />}>{crumb.label}</BreadcrumbLink>
                        ) : (
                          crumb.label
                        )}
                      </BreadcrumbItem>
                    </Fragment>
                  ))}
                </BreadcrumbList>
              </Breadcrumb>
              {page?.tools ? <span className="inline-flex max-md:hidden">{page.tools}</span> : null}
              <span className="ms-auto inline-flex items-center gap-3">
                <Button
                  variant="launcher"
                  size="field"
                  aria-keyshortcuts="Meta+K Control+K"
                  onClick={() => setPalette(true)}
                  className="w-65 justify-start max-md:hidden"
                >
                  <Icon name="search" />
                  <span className="flex-1 text-start font-regular text-muted-foreground">{t("search")}</span>
                  <Kbd>⌘K</Kbd>
                </Button>
                {eve ? (
                  <Button variant="ai" aria-pressed={eveFrame.open} className="max-md:hidden" onClick={eveFrame.toggle}>
                    <Icon name="sparkles" />
                    {t("askEve")}
                  </Button>
                ) : (
                  <Button variant="ai" aria-disabled title={t("soon")} className="max-md:hidden">
                    <Icon name="sparkles" />
                    {t("askEve")}
                  </Button>
                )}
                <Button
                  variant="ai"
                  size="touch"
                  aria-disabled
                  aria-label={t("askEve")}
                  title={t("soon")}
                  className="md:hidden"
                >
                  <Icon name="sparkles" />
                </Button>
                <span className="max-md:hidden">
                  <NotificationBell unread={unread} readOnly={impersonation !== null} />
                </span>
                <span className="max-md:hidden">
                  <AccountMenu user={user} organization={workspace.name} />
                </span>
              </span>
            </header>
            {/* On a phone the page scrolls itself, so the sticky bars (a configurator's price) stay in view. */}
            <div className="flex min-h-0 flex-1">
              <div className="flex min-h-0 min-w-0 flex-1 flex-col md:overflow-y-auto">{children}</div>
              {eveFrame.open ? (
                <EvePanel
                  topic={eveTopic}
                  asked={askedEve}
                  onClose={closeEve}
                  storageKey={`eve-session:${workspace.id}`}
                />
              ) : null}
            </div>
          </SidebarInset>
        </SidebarProvider>
      </PageTitleContext.Provider>
    </EveContext>
  );
  if (!branded) return frame;
  return (
    <BrandScope brand={branded} className="contents">
      {frame}
    </BrandScope>
  );
}

export type { Counts, Workspace };
export { AppFrame, FramePage };
