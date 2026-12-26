import { agentAccessService, can } from "@cpq-platform/services";
import { getFormatter, getLocale, getTranslations } from "next-intl/server";
import { FramePage } from "@/components/app/app-frame";
import { NoAccess } from "@/components/app/no-access";
import { getServiceContext } from "@/lib/server/context";
import { getDb } from "@/lib/server/db";
import { shortName } from "@/lib/short-name";
import { ago } from "@/lib/time";
import { AgentsView } from "./_components/agents-view";

/**
 * Board C40 (F6.3.6): the agents (Claude Code, Codex…) people let into the organization through MCP (board B15), and
 * their revocation. Owners and admins, as API keys.
 */
export default async function AgentsPage() {
  const ctx = await getServiceContext();
  if (!can(ctx, "apiKey:manage")) return <NoAccess role={ctx.role} needed="admin" support={ctx.readOnly ?? false} />;
  const [t, format, locale, agents] = await Promise.all([
    getTranslations("Agents"),
    getFormatter(),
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
          since: format.dateTime(a.createdAt, { day: "numeric", month: "short", year: "numeric" }),
          lastUsed: a.lastUsedAt ? ago(a.lastUsedAt, locale, now, "short") : t("never"),
        }))}
      />
    </>
  );
}
