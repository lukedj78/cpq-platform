import { platformCan } from "@cpq-platform/auth/permissions";
import { isProductionDeployment, readEnv } from "@cpq-platform/config";
import { parseFrom, sendingDomain } from "@cpq-platform/email";
import { platformSettingsService } from "@cpq-platform/services";
import { getDb } from "@/lib/server/db";
import { getPlatformContext } from "@/lib/server/platform";
import { EmailForm } from "./email-form";

/**
 * Board P23: who signs the platform's emails, and where they leave from. The keys stay in the deployment's
 * environment: the page says whether they are set, never what they are.
 */
export async function EmailSection() {
  const ctx = await getPlatformContext();
  const env = readEnv();
  const [snapshot, general] = await Promise.all([
    platformSettingsService.read(getDb(), ctx, "email"),
    platformSettingsService.general(getDb(), ctx),
  ]);
  const base = parseFrom(env.EMAIL_FROM);
  const production = isProductionDeployment(env);
  return (
    <EmailForm
      values={snapshot.values}
      base={base}
      domain={sendingDomain(env)}
      status={{
        key: Boolean(env.RESEND_API_KEY),
        redirect: production ? "production" : env.EMAIL_DEV_REDIRECT_TO ? "on" : "missing",
      }}
      canSave={platformCan(ctx.role, { settings: ["update"] })}
      timeZone={general.values.timeZone}
      updatedAt={snapshot.updatedAt?.toISOString() ?? null}
      updatedByName={snapshot.updatedByName}
    />
  );
}
