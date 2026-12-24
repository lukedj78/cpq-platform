import { aiKeysService, can } from "@cpq-platform/services";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { FramePage } from "@/components/app/app-frame";
import { getServiceContext } from "@/lib/server/context";
import { getDb } from "@/lib/server/db";
import { AiForm } from "./_components/ai-form";

/** Wireframe C14: how eve reaches a model for the organization, and its own provider key (BYOK). Owners and admins. */
export default async function AiSettingsPage() {
  const ctx = await getServiceContext();
  if (!can(ctx, "ai:manage")) notFound();
  const [t, settings, keys] = await Promise.all([
    getTranslations("AiSettings"),
    getTranslations("Settings"),
    aiKeysService.list(getDb(), ctx),
  ]);
  const saved = keys.find((k) => k.provider === "anthropic") ?? null;
  return (
    <>
      <FramePage crumb={t("title")} title={t("title")} detail={settings("title")} back="/app" />
      <AiForm
        initial={
          saved ? { last4: saved.last4, updatedAt: saved.updatedAt.toISOString(), by: saved.updatedByName } : null
        }
      />
    </>
  );
}
