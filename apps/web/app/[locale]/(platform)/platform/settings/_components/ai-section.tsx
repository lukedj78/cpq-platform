import { platformCan } from "@cpq-platform/auth/permissions";
import { atBudgetChoices, eveBudgetChoices, eveVersions, platformSettingsService } from "@cpq-platform/services";
import { PageHeader } from "@cpq-platform/ui/components/page-header";
import { getTranslations } from "next-intl/server";
import { getDb } from "@/lib/server/db";
import { getPlatformContext } from "@/lib/server/platform";
import { AiForm, type PlatformModel } from "./ai-form";

/** The platform's model as the deployment names it (agent/lib/model.ts): the page says what is set, never a key. */
function platformModelOf(env: Record<string, string | undefined>): PlatformModel {
  const choice = env.EVE_MODEL ?? "";
  if (choice.startsWith("gateway:"))
    // On Vercel the Gateway signs in with the deployment's own token: no key to store.
    return { provider: "gateway", variable: "AI_GATEWAY_API_KEY", set: Boolean(env.AI_GATEWAY_API_KEY || env.VERCEL) };
  if (choice === "anthropic")
    return { provider: "anthropic", variable: "ANTHROPIC_API_KEY", set: Boolean(env.ANTHROPIC_API_KEY) };
  if (choice === "fake") return { provider: "fake", variable: "EVE_MODEL", set: true };
  return { provider: "none", variable: "EVE_MODEL", set: false };
}

/** Board P24: which version of eve runs, whose keys it may use, and what it may spend for each tenant. */
export async function AiSection() {
  const ctx = await getPlatformContext();
  const [t, snapshot, general] = await Promise.all([
    getTranslations("PlatformSettings"),
    platformSettingsService.read(getDb(), ctx, "ai"),
    platformSettingsService.general(getDb(), ctx),
  ]);
  return (
    <div className="flex flex-col gap-4.5">
      <PageHeader
        className="max-md:hidden"
        as="h2"
        size="section"
        title={t("sections.ai")}
        description={t("ai.description")}
      />
      <AiForm
        values={snapshot.values}
        versions={[...eveVersions]}
        budgets={[...eveBudgetChoices]}
        atBudget={[...atBudgetChoices]}
        platform={platformModelOf(process.env)}
        canSave={platformCan(ctx.role, { settings: ["update"] })}
        timeZone={general.values.timeZone}
        updatedAt={snapshot.updatedAt?.toISOString() ?? null}
        updatedByName={snapshot.updatedByName}
      />
    </div>
  );
}
