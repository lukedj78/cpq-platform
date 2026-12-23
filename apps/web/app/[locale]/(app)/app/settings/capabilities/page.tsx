import { type Capability, capabilityService, platformSettingsService } from "@cpq-platform/services";
import { Badge } from "@cpq-platform/ui/components/badge";
import { Button } from "@cpq-platform/ui/components/button";
import { Card, CardContent } from "@cpq-platform/ui/components/card";
import { Icon, type IconName } from "@cpq-platform/ui/components/icon";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemTitle,
} from "@cpq-platform/ui/components/item";
import { PageHeader } from "@cpq-platform/ui/components/page-header";
import { getTranslations } from "next-intl/server";
import { FramePage } from "@/components/app/app-frame";
import { getServiceContext } from "@/lib/server/context";
import { getDb } from "@/lib/server/db";

const icons: Record<Capability, IconName> = {
  cpq: "sliders-horizontal",
  eve: "sparkles",
  widget: "globe",
  api: "key",
  sdk: "package",
  mcp: "plug-zap",
};

/** The short code beside each function's name, as the console names it. */
const codes: Record<Capability, string> = {
  cpq: "CPQ",
  eve: "AI",
  widget: "Widget",
  api: "API",
  sdk: "SDK",
  mcp: "MCP",
};

/**
 * Wireframe C4: the platform's functions and which are on for this organization. Read only: who runs the platform
 * switches them (P2); the organization asks for one that is off.
 */
export default async function CapabilitiesPage() {
  const ctx = await getServiceContext();
  const db = getDb();
  const [t, capabilities, settings] = await Promise.all([
    getTranslations("Capabilities"),
    capabilityService.of(db, ctx.organizationId),
    platformSettingsService.publicGeneral(db).then((g) => g.values),
  ]);
  const note = (c: (typeof capabilities)[number]) => {
    if (c.missing.length) return t("requires", { names: c.missing.map((m) => codes[m]).join(", ") });
    return t(c.enabled ? `notes.${c.key}` : "off");
  };
  const ask = (c: (typeof capabilities)[number]) =>
    settings.supportEmail
      ? `mailto:${settings.supportEmail}?subject=${encodeURIComponent(t("askSubject", { name: t(`names.${c.key}`) }))}`
      : null;

  return (
    <>
      <FramePage crumb={t("title")} title={t("title")} back="/app" />
      <div className="flex flex-1 flex-col gap-5 max-md:gap-3.5">
        <PageHeader
          className="max-md:hidden"
          as="h2"
          size="section"
          title={t("title")}
          description={t("description")}
        />
        <Card size="list" className="max-md:hidden">
          <CardContent>
            <ItemGroup gap={0}>
              {capabilities.map((c) => {
                const href = c.enabled ? null : ask(c);
                return (
                  <Item key={c.key} size="version">
                    <ItemMedia variant="icon">
                      <Icon name={icons[c.key]} />
                    </ItemMedia>
                    <ItemContent>
                      <ItemTitle>
                        {t(`names.${c.key}`)}
                        <span className="font-mono text-caption font-regular text-muted-foreground">
                          {codes[c.key]}
                        </span>
                      </ItemTitle>
                      <ItemDescription size="caption">{note(c)}</ItemDescription>
                    </ItemContent>
                    <ItemActions>
                      <Badge variant={c.enabled ? "success" : "neutral"}>{t(c.enabled ? "on" : "offBadge")}</Badge>
                      {href ? (
                        <Button variant="outline" render={<a href={href} />}>
                          {t("ask")}
                        </Button>
                      ) : null}
                    </ItemActions>
                  </Item>
                );
              })}
            </ItemGroup>
          </CardContent>
        </Card>
        <ItemGroup className="md:hidden">
          {capabilities.map((c) => (
            <Item key={c.key} variant="outline">
              <ItemContent>
                <ItemTitle>{t(`names.${c.key}`)}</ItemTitle>
              </ItemContent>
              <ItemActions>
                <Badge variant={c.enabled ? "success" : "neutral"}>{t(c.enabled ? "on" : "offBadge")}</Badge>
              </ItemActions>
            </Item>
          ))}
        </ItemGroup>
      </div>
    </>
  );
}
