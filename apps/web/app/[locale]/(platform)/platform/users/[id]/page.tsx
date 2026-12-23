import { platformCan } from "@cpq-platform/auth/permissions";
import { platformUserService, ServiceError } from "@cpq-platform/services";
import { Alert, AlertDescription, AlertTitle } from "@cpq-platform/ui/components/alert";
import { Avatar, AvatarFallback } from "@cpq-platform/ui/components/avatar";
import { Badge } from "@cpq-platform/ui/components/badge";
import { Button } from "@cpq-platform/ui/components/button";
import { Card, CardContent, CardHeader, CardTitle } from "@cpq-platform/ui/components/card";
import { DescriptionItem, DescriptionList } from "@cpq-platform/ui/components/description-list";
import { Icon } from "@cpq-platform/ui/components/icon";
import { PageHeader } from "@cpq-platform/ui/components/page-header";
import { notFound } from "next/navigation";
import { getFormatter, getLocale, getTranslations } from "next-intl/server";
import { ConsolePage } from "@/components/platform/console-frame";
import { initials } from "@/lib/initials";
import { getDb } from "@/lib/server/db";
import { getPlatformContext } from "@/lib/server/platform";
import { ago } from "@/lib/time";
import { device, deviceName } from "@/lib/user-agent";
import { ImpersonateButton } from "./_components/impersonate";
import {
  BanButton,
  CloseSession,
  PlatformRoleField,
  RevokeAllButton,
  UnbanButton,
  UserTabs,
} from "./_components/user-actions";

/** Wireframes P17 and P18: one person across the platform, their sign-in, their sessions, and the block. */
export default async function PlatformUserPage({ params }: PageProps<"/[locale]/platform/users/[id]">) {
  const { id } = await params;
  const ctx = await getPlatformContext();
  const user = await platformUserService.get(getDb(), ctx, id).catch((e) => {
    if (e instanceof ServiceError && e.code === "not_found") notFound();
    throw e;
  });
  // Who signs in with a code never gives a name: the email stands in for it.
  const name = user.name || user.email;
  const [t, roles, format, locale] = await Promise.all([
    getTranslations("PlatformUser"),
    getTranslations("Roles"),
    getFormatter(),
    getLocale(),
  ]);
  const can = {
    ban: platformCan(ctx.role, { user: ["ban"] }) && user.id !== ctx.userId && user.platformRole !== "platform-owner",
    revoke: platformCan(ctx.role, { session: ["revoke"] }),
    setRole: platformCan(ctx.role, { user: ["set-role"] }),
    // Board P19: a tenant's user who isn't blocked; an operator's account is never entered.
    impersonate:
      platformCan(ctx.role, { user: ["impersonate"] }) &&
      user.id !== ctx.userId &&
      user.platformRole === null &&
      !user.banned,
    impersonateFull: platformCan(ctx.role, { user: ["update"] }),
  };
  const status = user.banned ? (
    <Badge variant="destructive">{t("banned")}</Badge>
  ) : (
    <Badge variant="success">{t("active")}</Badge>
  );
  const date = (d: Date) => format.dateTime(d, { dateStyle: "medium" });
  const sessions = user.sessions.map((s) => ({ ...s, device: device(s.userAgent) }));

  return (
    <main className="flex flex-1 flex-col gap-6 px-10 py-8 max-md:gap-3.5 max-md:p-4">
      <ConsolePage
        crumb={name}
        title={name}
        detail={t("detail", { status: user.banned ? t("banned") : t("active") })}
        back="/platform/users"
      />
      <PageHeader
        className="max-md:hidden"
        eyebrow={t("eyebrow", { email: user.email })}
        title={name}
        status={status}
        actions={
          <>
            {can.impersonate ? (
              <ImpersonateButton
                userId={user.id}
                name={name}
                organization={user.tenants[0]?.name ?? null}
                canFull={can.impersonateFull}
              />
            ) : null}
            {can.revoke && !user.banned ? <RevokeAllButton userId={user.id} /> : null}
            {user.banned ? (
              can.ban ? (
                <UnbanButton userId={user.id} variant="default" />
              ) : null
            ) : can.ban ? (
              <BanButton userId={user.id} name={name} sessions={user.sessions.length} />
            ) : null}
          </>
        }
      />
      {user.banned ? (
        <Alert variant="destructive">
          <Icon name="user-x" />
          <AlertTitle>
            {user.banExpires ? t("bannedUntil", { date: date(user.banExpires) }) : t("bannedTitle")}
          </AlertTitle>
          <AlertDescription>{t("bannedReason", { reason: user.banReason ?? "" })}</AlertDescription>
        </Alert>
      ) : null}
      <UserTabs>
        <div className="grid items-start gap-5 max-md:gap-3.5 md:grid-cols-2">
          <div className="flex flex-col gap-5 max-md:gap-3.5">
            <Card size="board">
              <CardHeader>
                <CardTitle>{t("tenants")}</CardTitle>
              </CardHeader>
              <CardContent gap="board" className="flex flex-col">
                {user.tenants.length === 0 ? (
                  <p className="m-0 text-label text-muted-foreground">{t("noTenants")}</p>
                ) : (
                  <>
                    <div className="md:hidden">
                      <DescriptionList>
                        {user.tenants.map((o) => (
                          <DescriptionItem key={o.id} term={o.name} mono={false}>
                            {roles(o.role)}
                          </DescriptionItem>
                        ))}
                      </DescriptionList>
                    </div>
                    <ul className="m-0 flex list-none flex-col p-0 max-md:hidden">
                      {user.tenants.map((o) => (
                        <li key={o.id} className="flex items-center gap-3 border-b border-(--surface-sunken) py-2.5">
                          <Avatar size="brand" tone="person" aria-hidden="true">
                            <AvatarFallback>{initials(o.name)}</AvatarFallback>
                          </Avatar>
                          <span className="grid min-w-0 flex-1 leading-tight">
                            <span className="truncate font-label">{o.name}</span>
                            <small className="text-caption text-muted-foreground">
                              {t("since", { date: date(o.since) })}
                            </small>
                          </span>
                          <Badge variant="neutral">{roles(o.role)}</Badge>
                          <Button variant="ghost" aria-disabled title={t("soon")}>
                            <Icon name="chevron-right" />
                            {t("openTenant")}
                          </Button>
                        </li>
                      ))}
                    </ul>
                    <p className="m-0 text-caption text-muted-foreground max-md:hidden">{t("tenantRoleNote")}</p>
                  </>
                )}
              </CardContent>
            </Card>
            <Card size="board">
              <CardHeader>
                <CardTitle>{t("platformRole")}</CardTitle>
              </CardHeader>
              <CardContent>
                <PlatformRoleField userId={user.id} role={user.platformRole} disabled={!can.setRole} />
              </CardContent>
            </Card>
          </div>
          <div className="flex flex-col gap-5 max-md:gap-3.5">
            <Card size="board" className="max-md:hidden">
              <CardHeader>
                <CardTitle>{t("access")}</CardTitle>
              </CardHeader>
              <CardContent>
                <DescriptionList>
                  <DescriptionItem term={t("passkey")} mono={false}>
                    {user.passkeys.length ? user.passkeys.join(" · ") : t("none")}
                  </DescriptionItem>
                  <DescriptionItem term={t("emailCode")} mono={false}>
                    {t("alwaysAvailable")}
                  </DescriptionItem>
                  <DescriptionItem term={t("firstAccess")} mono={false}>
                    {date(user.createdAt)}
                  </DescriptionItem>
                </DescriptionList>
              </CardContent>
            </Card>
            <Card size="board">
              <CardHeader>
                <CardTitle>{t("sessions", { count: sessions.length })}</CardTitle>
              </CardHeader>
              <CardContent>
                {sessions.length === 0 ? (
                  <p className="m-0 text-label text-muted-foreground">
                    {user.banned ? t("noSessionsBanned") : t("noSessions")}
                  </p>
                ) : (
                  <>
                    <div className="md:hidden">
                      <DescriptionList>
                        {sessions.map((s) => (
                          <DescriptionItem key={s.id} term={deviceName(s.device)} mono={false}>
                            {ago(s.lastSeenAt, locale)}
                          </DescriptionItem>
                        ))}
                      </DescriptionList>
                    </div>
                    <ul className="m-0 flex list-none flex-col p-0 max-md:hidden">
                      {sessions.map((s) => (
                        <li key={s.id} className="flex items-center gap-3 border-b border-(--surface-sunken) py-2.5">
                          <Avatar size="tile" shape="square" tone="muted" aria-hidden="true">
                            <Icon name={s.device.mobile ? "smartphone" : "monitor"} />
                          </Avatar>
                          <span className="grid min-w-0 flex-1 leading-tight">
                            <span className="truncate font-label">{deviceName(s.device)}</span>
                            <small className="text-caption text-muted-foreground">
                              {[s.ipAddress, ago(s.lastSeenAt, locale)].filter(Boolean).join(" · ")}
                            </small>
                          </span>
                          {can.revoke ? <CloseSession userId={user.id} sessionId={s.id} /> : null}
                        </li>
                      ))}
                    </ul>
                  </>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </UserTabs>
      <div className="sticky bottom-0 -mx-4 mt-auto -mb-4 flex gap-2 border-t border-border bg-background px-4 pt-3 pb-7 md:hidden">
        {can.impersonate ? (
          <ImpersonateButton
            userId={user.id}
            name={name}
            organization={user.tenants[0]?.name ?? null}
            canFull={can.impersonateFull}
            size="bar"
          />
        ) : null}
        {user.banned ? (
          can.ban ? (
            <UnbanButton userId={user.id} variant="default" size="bar" />
          ) : null
        ) : can.ban ? (
          <BanButton userId={user.id} name={name} sessions={user.sessions.length} size="bar" />
        ) : null}
      </div>
    </main>
  );
}
