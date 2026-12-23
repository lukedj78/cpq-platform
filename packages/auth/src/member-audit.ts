import type { Db } from "@cpq-platform/db";
import { schema, withTenant } from "@cpq-platform/db";
import { eq } from "drizzle-orm";

/** Where a person is (board C29): the session's device and its address, the address keeping its first half only. */
export function sessionSource(s: { ipAddress?: string | null; userAgent?: string | null }): {
  device?: string;
  ip?: string;
} {
  const ua = s.userAgent ?? "";
  const devices: [RegExp, string][] = [
    [/iPhone/, "iPhone"],
    [/iPad/, "iPad"],
    [/Android/, "Android"],
    [/Macintosh|Mac OS X/, "Mac"],
    [/Windows/, "Windows"],
    [/Linux/, "Linux"],
  ];
  const device = devices.find(([re]) => re.test(ua))?.[1];
  return { ...(device ? { device } : {}), ...(s.ipAddress ? { ip: maskIp(s.ipAddress) } : {}) };
}

/** 93.41.12.7 → 93.41.x.x; 2001:db8:1:2::5 → 2001:db8:… */
export function maskIp(raw: string): string {
  const ip = raw.replace(/^::ffff:/i, "");
  if (ip.includes(".") && !ip.includes(":")) return `${ip.split(".").slice(0, 2).join(".")}.x.x`;
  return `${ip.split(":").slice(0, 2).join(":")}:…`;
}

type Returned = Record<string, unknown> | null | undefined;

/**
 * Boards C7, C29: a change to the organization's people, as the activity register writes it. From the auth
 * endpoint that made it and what it answered; null for any other endpoint or a failed call.
 */
export function memberEvent(
  path: string,
  returned: unknown,
): {
  action: "member.invited" | "member.role" | "member.removed";
  organizationId: string;
  userId?: string;
  details: Record<string, unknown>;
} | null {
  if (!returned || typeof returned !== "object" || returned instanceof Error) return null;
  const r = returned as Record<string, unknown>;
  const str = (v: unknown) => (typeof v === "string" ? v : undefined);
  if (path === "/organization/invite-member") {
    const organizationId = str(r.organizationId);
    return organizationId
      ? { action: "member.invited", organizationId, details: { name: str(r.email), role: str(r.role) } }
      : null;
  }
  if (path === "/organization/update-member-role") {
    const organizationId = str(r.organizationId);
    return organizationId
      ? { action: "member.role", organizationId, userId: str(r.userId), details: { role: str(r.role) } }
      : null;
  }
  if (path === "/organization/remove-member") {
    const m = (r.member ?? null) as Returned;
    const organizationId = str(m?.organizationId);
    return organizationId
      ? { action: "member.removed", organizationId, userId: str(m?.userId), details: { role: str(m?.role) } }
      : null;
  }
  return null;
}

/** Writes the event in the tenant's register, the person it is about named as they were at the time. */
export async function recordMemberEvent(
  db: Db,
  event: NonNullable<ReturnType<typeof memberEvent>>,
  actor: { userId: string; ipAddress?: string | null; userAgent?: string | null },
): Promise<void> {
  let name = event.details.name;
  if (event.userId) {
    const [u] = await db.select({ name: schema.user.name }).from(schema.user).where(eq(schema.user.id, event.userId));
    name = u?.name ?? name;
  }
  const source = sessionSource(actor);
  await withTenant(db, { organizationId: event.organizationId }, (tx) =>
    tx.insert(schema.auditLog).values({
      organizationId: event.organizationId,
      actorId: actor.userId,
      channel: "ui",
      action: event.action,
      subjectType: "member",
      subjectId: event.userId ?? null,
      subjectLabel: typeof name === "string" ? name : null,
      details: { ...event.details, name, ...(source.device || source.ip ? { source } : {}) },
    }),
  );
}

/**
 * Board B15 in the activity register: the person authorized an agent (Claude Code, Cursor…) to use the MCP for the
 * organization. From the consent endpoint's answer, a redirect to the agent that carries a code; null when the
 * person cancelled, the call failed, or the endpoint is another.
 */
export function agentEvent(
  path: string,
  returned: unknown,
  body: unknown,
): { clientId: string; scopes: string[] } | null {
  if (path !== "/oauth2/consent" || !returned || typeof returned !== "object" || returned instanceof Error) return null;
  const url = (returned as Record<string, unknown>).url;
  if (typeof url !== "string" || !URL.canParse(url) || !new URL(url).searchParams.get("code")) return null;
  const query = (body as Record<string, unknown> | null)?.oauth_query;
  if (typeof query !== "string") return null;
  const params = new URLSearchParams(query);
  const clientId = params.get("client_id");
  return clientId ? { clientId, scopes: (params.get("scope") ?? "").split(" ").filter(Boolean) } : null;
}

/** Writes the authorization in the register of the organization the agent will see, the agent named as it registered. */
export async function recordAgentEvent(
  db: Db,
  event: NonNullable<ReturnType<typeof agentEvent>>,
  actor: { userId: string; activeOrganizationId?: string | null; ipAddress?: string | null; userAgent?: string | null },
): Promise<void> {
  const organizationId = actor.activeOrganizationId;
  if (!organizationId) return;
  const [client] = await db
    .select({ name: schema.oauthClient.name })
    .from(schema.oauthClient)
    .where(eq(schema.oauthClient.clientId, event.clientId));
  const source = sessionSource(actor);
  await withTenant(db, { organizationId }, (tx) =>
    tx.insert(schema.auditLog).values({
      organizationId,
      actorId: actor.userId,
      channel: "ui",
      action: "agent.authorized",
      subjectType: "agent",
      subjectId: event.clientId,
      subjectLabel: client?.name ?? event.clientId,
      details: { scopes: event.scopes, ...(source.device || source.ip ? { source } : {}) },
    }),
  );
}
