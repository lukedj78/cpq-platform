import { agentAccessService, can } from "@cpq-platform/services";
import { getLocale, getTranslations } from "next-intl/server";
import { FramePage } from "@/components/app/app-frame";
import { NoAccess } from "@/components/app/no-access";
import { getServiceContext } from "@/lib/server/context";
import { getDb } from "@/lib/server/db";
import { shortName } from "@/lib/short-name";
import { ago } from "@/lib/time";
import { AgentsView } from "./_components/agents-view";

/**
 * F6.3.6: the agents (Claude Code, Codex…) people let into the organization through MCP (board B15), and their
 * revocation. No board of its own yet: it follows C5's list of API keys. Owners and admins, as API keys.
 */
export default async function AgentsPage() {
  const ctx = await getServiceContext();
  if (!can(ctx, "apiKey:manage")) return <NoAccess role={ctx.role} needed="admin" support={ctx.readOnly ?? false} />;
  const [t, locale, agents] = await Promise.all([
    getTranslations("Agents"),
    getLocale(),
    agentAccessService.list(getDb(), ctx),
  ]);
  const now = Date.now();
  return (
    <>
      <FramePage crumb={t("title")} title={t("title")} back="/app" />
      <AgentsView
        agents={agents.map((a) => ({
          id: a.id,
          agent: a.agent,
          person: a.person.name ? shortName(a.person.name) : "—",
          scopes: a.scopes,
          since: ago(a.createdAt, locale, now, "short"),
          lastUsed: a.lastUsedAt ? ago(a.lastUsedAt, locale, now, "short") : t("never"),
        }))}
      />
    </>
  );
}
