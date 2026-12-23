import { platformCan } from "@cpq-platform/auth/permissions";
import { type Capability, ServiceError, tenantService } from "@cpq-platform/services";
import { Alert, AlertDescription, AlertTitle } from "@cpq-platform/ui/components/alert";
import { Avatar, AvatarFallback } from "@cpq-platform/ui/components/avatar";
import { Badge } from "@cpq-platform/ui/components/badge";
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@cpq-platform/ui/components/card";
import { DescriptionItem, DescriptionList } from "@cpq-platform/ui/components/description-list";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@cpq-platform/ui/components/empty";
import { Icon } from "@cpq-platform/ui/components/icon";
import { PageHeader } from "@cpq-platform/ui/components/page-header";
import { notFound } from "next/navigation";
import { getFormatter, getLocale, getTranslations } from "next-intl/server";
import { ConsolePage } from "@/components/platform/console-frame";
import { initials } from "@/lib/initials";
import { getDb } from "@/lib/server/db";
import { getPlatformContext } from "@/lib/server/platform";
import { ago } from "@/lib/time";
import { ImpersonateButton } from "../../users/[id]/_components/impersonate";
import { TenantStatus } from "../_components/tenant-status";
import { CapabilitySwitch, PlanField, ReactivateButton, SuspendButton } from "./_components/tenant-actions";
import { TenantTabs } from "./_components/tenant-tabs";

const capabilityNames: Record<Capability, string> = {
  cpq: "CPQ",
  eve: "eve",
  widget: "Widget",
  api: "API",
  sdk: "SDK",
  mcp: "MCP",
};

/** Board P2: one tenant. Its functions (F2.10), plan and status, people and packs; suspension with a reason. */
export default async function PlatformTenantPage({ params }: PageProps<"/[locale]/platform/tenants/[id]">) {
  const { id } = await params;
  const ctx = await getPlatformContext();
  const now = new Date();
  const tenant = await tenantService.get(getDb(), ctx, id, now).catch((e) => {
    if (e instanceof ServiceError && e.code === "not_found") notFound();
    throw e;
  });
  const [t, list, roles, format, locale] = await Promise.all([
    getTranslations("PlatformTenant"),
    getTranslations("PlatformTenants"),
    getTranslations("Roles"),
    getFormatter(),
    getLocale(),
  ]);
  const can = {
    capabilities: platformCan(ctx.role, { capability: ["update"] }),
    update: platformCan(ctx.role, { tenant: ["update"] }),
    suspend: platformCan(ctx.role, { tenant: ["suspend"] }),
  };
  const suspended = tenant.status === "suspended";
  // Board P2 «Accedi come supporto»: into this tenant as its owner, the person who sees all of it.
  const owner = tenant.people.find((p) => p.role.split(",").includes("owner"));
  const support =
    owner && platformCan(ctx.role, { user: ["impersonate"] }) ? (
      <ImpersonateButton
        userId={owner.userId}
        name={owner.name || owner.email}
        organization={tenant.name}
        organizationId={tenant.id}
        canFull={platformCan(ctx.role, { user: ["update"] })}
        label={t("support")}
      />
    ) : null;
  const plan = list(`plans.${tenant.plan}`);
  const date = (d: Date) => format.dateTime(d, { dateStyle: "medium" });
  const region = t.has(`regions.${tenant.region}`)
    ? t(`regions.${tenant.region}` as "regions.eu-central")
    : tenant.region;
  const capabilityNote = (c: (typeof tenant.capabilities)[number]) =>
    c.missing.length
      ? t("requires", { names: c.missing.map((m) => capabilityNames[m]).join(", ") })
      : t(`notes.${c.key}`);

  const statusAction = suspended ? (
    can.suspend ? (
      <ReactivateButton tenantId={tenant.id} />
    ) : null
  ) : can.suspend ? (
    <SuspendButton tenantId={tenant.id} name={tenant.name} />
  ) : null;

  const capabilities = (
    <div className="grid items-start gap-5 max-md:gap-3.5 md:grid-cols-[1.2fr_1fr]">
      <Card size="board" className="max-md:hidden">
        <CardHeader>
          <CardTitle>{t("capabilities")}</CardTitle>
          <CardAction>
            <Badge variant="neutral">{plan}</Badge>
          </CardAction>
        </CardHeader>
        <CardContent gap="board">
          <ul className="m-0 flex list-none flex-col p-0">
            {tenant.capabilities.map((c) => (
              <li key={c.key} className="flex items-center gap-3 border-b border-(--surface-sunken) py-2.5">
                <span className="w-20 font-mono font-label">{capabilityNames[c.key]}</span>
                <span className="flex-1 text-label text-muted-foreground">{capabilityNote(c)}</span>
                <CapabilitySwitch
                  tenantId={tenant.id}
                  capability={c.key}
                  label={capabilityNames[c.key]}
                  checked={c.chosen}
                  disabled={!can.capabilities}
                />
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
      <ul className="m-0 flex list-none flex-col gap-3.5 p-0 md:hidden">
        {tenant.capabilities.map((c) => (
          <li key={c.key}>
            <Card padding="row">
              <span className="flex items-center gap-3">
                <span className="flex-1 font-mono font-label">{capabilityNames[c.key]}</span>
                <span className="text-caption text-muted-foreground">{capabilityNote(c)}</span>
                <CapabilitySwitch
                  tenantId={tenant.id}
                  capability={c.key}
                  label={capabilityNames[c.key]}
                  checked={c.chosen}
                  disabled={!can.capabilities}
                />
              </span>
            </Card>
          </li>
        ))}
      </ul>
      <div className="flex flex-col gap-5 max-md:hidden">
        <Card size="board">
          <CardHeader>
            <CardTitle>{t("limits")}</CardTitle>
          </CardHeader>
          <CardContent gap="board">
            <DescriptionList>
              {(["apiCalls", "eveDocuments", "aiBudget", "configurations"] as const).map((k) => (
                <DescriptionItem key={k} term={t(`limit.${k}`)}>
                  —
                </DescriptionItem>
              ))}
            </DescriptionList>
          </CardContent>
        </Card>
        <Card size="board">
          <CardHeader>
            <CardTitle>{t("environment")}</CardTitle>
          </CardHeader>
          <CardContent gap="board">
            <DescriptionList>
              <DescriptionItem term={t("region")} mono={false}>
                {region}
              </DescriptionItem>
              <DescriptionItem term={t("database")} mono={false}>
                {t("databaseShared")}
              </DescriptionItem>
              <DescriptionItem term={t("dedicated")} mono={false}>
                <Badge variant="ink">R3</Badge>
              </DescriptionItem>
            </DescriptionList>
          </CardContent>
        </Card>
      </div>
    </div>
  );

  const overview = (
    <div className="grid items-start gap-5 max-md:gap-3.5 md:grid-cols-2">
      <Card size="board">
        <CardHeader>
          <CardTitle>{t("account")}</CardTitle>
        </CardHeader>
        <CardContent gap="md" className="flex flex-col">
          <DescriptionList>
            <DescriptionItem term={t("address")}>{tenant.slug}</DescriptionItem>
            <DescriptionItem term={t("created")} mono={false}>
              {date(tenant.createdAt)}
            </DescriptionItem>
            <DescriptionItem term={list("columns.members")}>{tenant.members}</DescriptionItem>
            <DescriptionItem term={list("columns.products")}>{tenant.products}</DescriptionItem>
            <DescriptionItem term={list("columns.lastActivity")} mono={false}>
              {tenant.lastActivityAt ? ago(tenant.lastActivityAt, locale) : list("never")}
            </DescriptionItem>
            {tenant.trialEndsAt ? (
              <DescriptionItem term={t("trialEnds")} mono={false}>
                {date(tenant.trialEndsAt)}
              </DescriptionItem>
            ) : null}
          </DescriptionList>
          <PlanField tenantId={tenant.id} plan={tenant.plan} disabled={!can.update} />
        </CardContent>
      </Card>
    </div>
  );

  const members =
    tenant.people.length === 0 ? (
      <Empty>
        <EmptyHeader>
          <EmptyTitle>{t("noMembers")}</EmptyTitle>
          <EmptyDescription>{t("noMembersDescription")}</EmptyDescription>
        </EmptyHeader>
      </Empty>
    ) : (
      <Card size="board">
        <CardContent gap="board">
          <ul className="m-0 flex list-none flex-col p-0">
            {tenant.people.map((p) => (
              <li key={p.userId} className="flex items-center gap-3 border-b border-(--surface-sunken) py-2.5">
                <Avatar size="brand" tone="person" aria-hidden="true">
                  <AvatarFallback>{initials(p.name || p.email)}</AvatarFallback>
                </Avatar>
                <span className="grid min-w-0 flex-1 leading-tight">
                  <span className="truncate font-label">{p.name || p.email}</span>
                  <small className="truncate text-caption text-muted-foreground">{p.email}</small>
                </span>
                <Badge variant="neutral">{roles(p.role)}</Badge>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
    );

  const packs =
    tenant.packs.length === 0 ? (
      <Empty>
        <EmptyHeader>
          <EmptyTitle>{t("noPacks")}</EmptyTitle>
          <EmptyDescription>{t("noPacksDescription")}</EmptyDescription>
        </EmptyHeader>
      </Empty>
    ) : (
      <Card size="board">
        <CardContent gap="board">
          <DescriptionList>
            {tenant.packs.map((p) => (
              <DescriptionItem key={p.id} term={p.name}>
                {p.id}
              </DescriptionItem>
            ))}
          </DescriptionList>
        </CardContent>
      </Card>
    );

  const log = (
    <Empty>
      <EmptyHeader>
        <EmptyTitle>{t("logTitle")}</EmptyTitle>
        <EmptyDescription>{t("logSoon")}</EmptyDescription>
      </EmptyHeader>
    </Empty>
  );

  return (
    <main className="flex flex-1 flex-col gap-6 px-10 py-8 max-md:gap-3.5 max-md:p-4">
      <ConsolePage crumb={tenant.name} title={tenant.name} detail={t("detail")} back="/platform/tenants" />
      <PageHeader
        className="max-md:hidden"
        eyebrow={t("eyebrow", {
          slug: tenant.slug,
          region: t(`regionShort.${tenant.region === "eu-central" ? "eu" : "other"}`),
        })}
        title={tenant.name}
        status={
          <>
            <TenantStatus tenant={tenant} now={now} />
            <Badge variant="neutral">{plan}</Badge>
          </>
        }
        actions={
          <>
            {support}
            {statusAction}
          </>
        }
      />
      {suspended ? (
        <Alert variant="destructive">
          <Icon name="pause" />
          <AlertTitle>{t("suspendedTitle")}</AlertTitle>
          <AlertDescription>{t("suspendedReason", { reason: tenant.suspendedReason ?? "" })}</AlertDescription>
        </Alert>
      ) : null}
      <TenantTabs panels={{ overview, capabilities, members, packs, log }} />
      {statusAction || support ? (
        <div className="fixed inset-x-0 bottom-0 flex gap-2.5 border-t bg-background p-4 md:hidden">
          {owner && support ? (
            <ImpersonateButton
              userId={owner.userId}
              name={owner.name || owner.email}
              organization={tenant.name}
              organizationId={tenant.id}
              canFull={platformCan(ctx.role, { user: ["update"] })}
              label={t("supportShort")}
              size="lg"
              className="flex-1"
            />
          ) : null}
          {!can.suspend ? null : suspended ? (
            <ReactivateButton tenantId={tenant.id} size="lg" className="flex-1" />
          ) : (
            <SuspendButton tenantId={tenant.id} name={tenant.name} size="lg" className="flex-1" />
          )}
        </div>
      ) : null}
    </main>
  );
}
