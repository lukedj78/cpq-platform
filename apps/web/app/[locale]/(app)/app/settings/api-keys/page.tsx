import { apiKeyService, can } from "@cpq-platform/services";
import { getLocale, getTranslations } from "next-intl/server";
import { FramePage } from "@/components/app/app-frame";
import { NoAccess } from "@/components/app/no-access";
import { getServiceContext } from "@/lib/server/context";
import { getDb } from "@/lib/server/db";
import { shortName } from "@/lib/short-name";
import { ago } from "@/lib/time";
import { ApiKeysView } from "./_components/api-keys-view";

/** Board C5 (API keys and their permissions; state E). Owners and admins (F6.1). */
export default async function ApiKeysPage() {
  const ctx = await getServiceContext();
  if (!can(ctx, "apiKey:manage")) return <NoAccess role={ctx.role} needed="admin" support={ctx.readOnly ?? false} />;
  const [t, locale, keys] = await Promise.all([
    getTranslations("ApiKeys"),
    getLocale(),
    apiKeyService.list(getDb(), ctx),
  ]);
  const now = Date.now();
  return (
    <>
      <FramePage crumb={t("title")} title={t("title")} back="/app" />
      <ApiKeysView
        keys={keys.map((k) => ({
          id: k.id,
          name: k.name,
          start: `${k.start}…`,
          scopes: k.scopes,
          lastUsed: k.lastUsedAt ? ago(k.lastUsedAt, locale, now, "short") : t("never"),
          createdBy: k.createdBy.name ? shortName(k.createdBy.name) : "—",
        }))}
      />
    </>
  );
}
