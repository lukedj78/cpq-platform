import { aiKeysService, can, platformSettingsService } from "@cpq-platform/services";
import { getTranslations } from "next-intl/server";
import { FramePage } from "@/components/app/app-frame";
import { NoAccess } from "@/components/app/no-access";
import { getServiceContext } from "@/lib/server/context";
import { getDb } from "@/lib/server/db";
import { AiForm } from "./_components/ai-form";

/** Wireframe C14: how eve reaches a model for the organization, and its own provider key (BYOK). Owners and admins. */
export default async function AiSettingsPage() {
  const ctx = await getServiceContext();
  if (!can(ctx, "ai:manage")) return <NoAccess role={ctx.role} needed="admin" support={ctx.readOnly ?? false} />;
  const [t, settings, keys, platform] = await Promise.all([
    getTranslations("AiSettings"),
    getTranslations("Settings"),
    aiKeysService.list(getDb(), ctx),
    platformSettingsService.aiForApp(getDb()),
  ]);
  const saved = keys.find((k) => k.provider === "anthropic") ?? null;
  return (
    <>
      <FramePage crumb={t("title")} title={t("title")} detail={settings("title")} back="/app" />
      <AiForm
        ownAllowed={platform.ownKeys}
        initial={
          saved ? { last4: saved.last4, updatedAt: saved.updatedAt.toISOString(), by: saved.updatedByName } : null
        }
      />
    </>
  );
}
