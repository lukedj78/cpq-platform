import { can, type OrganizationPack, organizationPackService } from "@cpq-platform/services";
import { Alert, AlertDescription, AlertTitle } from "@cpq-platform/ui/components/alert";
import { Badge } from "@cpq-platform/ui/components/badge";
import { Button } from "@cpq-platform/ui/components/button";
import { Card } from "@cpq-platform/ui/components/card";
import { Icon } from "@cpq-platform/ui/components/icon";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from "@cpq-platform/ui/components/item";
import { PageHeader } from "@cpq-platform/ui/components/page-header";
import { getTranslations } from "next-intl/server";
import { FramePage } from "@/components/app/app-frame";
import { NoAccess } from "@/components/app/no-access";
import { Link } from "@/i18n/navigation";
import { getServiceContext } from "@/lib/server/context";
import { getDb } from "@/lib/server/db";
import { InstallPackButton } from "./_components/pack-buttons";

/** Wireframe C20: the industry packs the organization has, and the ones it can install. Owners and admins. */
export default async function PacksSettingsPage() {
  const ctx = await getServiceContext();
  if (!can(ctx, "organization:update"))
    return <NoAccess role={ctx.role} needed="admin" support={ctx.readOnly ?? false} />;
  const [t, packs] = await Promise.all([
    getTranslations("OrganizationPacks"),
    organizationPackService.list(getDb(), ctx),
  ]);
  const installed = packs.filter((p) => p.installed);
  const available = packs.filter((p) => !p.installed);
  // "2 template di prodotto · 34 regole tipiche": what it holds none of is left out.
  const line = (p: OrganizationPack, words: "contents" | "short") =>
    (["templates", "tables", "rules"] as const)
      .filter((k) => p.contents[k].length > 0)
      .map((k) => t(`${words}.${k}`, { count: p.contents[k].length }))
      .join(" · ");
  const href = (p: OrganizationPack) => `/app/settings/packs/${p.id}`;

  return (
    <>
      <FramePage crumb={t("title")} title={t("title")} back="/app" />
      <div className="flex flex-col gap-5 max-md:hidden">
        <PageHeader as="h2" size="section" title={t("title")} description={t("description")} />
        {installed.map((p) => (
          <Item key={p.id} variant="card" state="chosen" size="feature">
            <ItemMedia variant="icon-lg">
              <Icon name="package" />
            </ItemMedia>
            <ItemContent gap={0}>
              <ItemTitle>
                {p.name}
                <span className="font-mono text-label font-normal">v{p.version}</span>
                <Badge variant="success">{t("installed")}</Badge>
              </ItemTitle>
              <ItemDescription size="label">
                {[line(p, "contents"), p.update === null ? null : t("updateAvailable", { version: p.update })]
                  .filter(Boolean)
                  .join(" · ")}
              </ItemDescription>
            </ItemContent>
            <ItemActions>
              <Button variant="outline" render={<Link href={href(p)} />}>
                {t(p.update === null ? "open" : "news")}
              </Button>
              {p.update === null ? null : <InstallPackButton packId={p.id} name={p.name} update={p.update} />}
            </ItemActions>
          </Item>
        ))}
        <Alert variant="neutral" appearance="soft-tone">
          <Icon name="info" />
          <AlertTitle>{t("sameEngine")}</AlertTitle>
          <AlertDescription>{t("sameEngineDetail")}</AlertDescription>
        </Alert>
        <h3 className="m-0 font-label text-lead">{t("available")}</h3>
        {available.length ? (
          <div className="grid grid-cols-2 gap-4">
            {available.map((p) => (
              <Card key={p.id} padding="feature" gap="sm">
                <Item variant="bare" size="line">
                  <ItemMedia>
                    <Icon name="package" />
                  </ItemMedia>
                  <ItemContent>
                    <ItemTitle render={<Link href={href(p)} />}>{p.name}</ItemTitle>
                  </ItemContent>
                  <span className="font-mono text-caption leading-5">v{p.version}</span>
                </Item>
                <p className="m-0 text-label text-muted-foreground">{p.description ?? line(p, "contents")}</p>
                <InstallPackButton packId={p.id} name={p.name} update={null} variant="outline" className="w-full" />
              </Card>
            ))}
          </div>
        ) : (
          <p className="m-0 text-label text-muted-foreground">{t("none")}</p>
        )}
      </div>
      <div className="flex flex-col gap-3.5 md:hidden">
        {installed.map((p) => (
          <Item key={p.id} variant="card" state="chosen" size="feature">
            <ItemContent>
              <ItemTitle render={<Link href={href(p)} />}>
                {p.name}
                <span className="font-mono text-label font-normal">v{p.version}</span>
                <Badge variant="success">{t("installed")}</Badge>
              </ItemTitle>
              <ItemDescription size="label">{line(p, "short")}</ItemDescription>
            </ItemContent>
            {p.update === null ? null : (
              <ItemActions className="w-full">
                <InstallPackButton
                  packId={p.id}
                  name={p.name}
                  update={p.update}
                  variant="outline"
                  className="w-full"
                  icon
                />
              </ItemActions>
            )}
          </Item>
        ))}
        {available.map((p) => (
          <Item key={p.id} variant="card" size="entry" nowrap>
            <ItemContent>
              <ItemTitle render={<Link href={href(p)} />}>{p.name}</ItemTitle>
              <ItemDescription size="detail">
                {`v${p.version} · ${p.contents.templates.join(", ").toLowerCase()}`}
              </ItemDescription>
            </ItemContent>
            <ItemActions>
              <InstallPackButton packId={p.id} name={p.name} update={null} variant="outline" />
            </ItemActions>
          </Item>
        ))}
      </div>
    </>
  );
}
