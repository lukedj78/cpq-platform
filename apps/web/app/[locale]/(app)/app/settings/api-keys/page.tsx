import { apiKeyService, can } from "@cpq-platform/services";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { FramePage } from "@/components/app/app-frame";
import { getServiceContext } from "@/lib/server/context";
import { getDb } from "@/lib/server/db";
import { ago } from "@/lib/time";
import { ApiKeysView } from "./_components/api-keys-view";

/** «Luca D.»: the first name and the surname's initial, as the board writes who made a key. */
function shortName(full: string) {
  const [first, ...rest] = full.trim().split(/\s+/);
  const last = rest.at(-1);
  return last ? `${first} ${last[0]?.toUpperCase()}.` : (first ?? "");
}

/** Board C5 (API keys and their permissions; state E). Owners and admins (F6.1). */
export default async function ApiKeysPage() {
  const ctx = await getServiceContext();
  if (!can(ctx, "apiKey:manage")) notFound();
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
