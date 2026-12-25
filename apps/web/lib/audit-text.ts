import type { AuditRow } from "@cpq-platform/services";
import { productCode } from "./product-code";

/** The register's origins as the boards name them (C7: app, eve, API, MCP). */
export const AUDIT_CHANNELS = ["ui", "eve", "api", "mcp", "pack", "platform"] as const;
export type AuditChannelKey = (typeof AUDIT_CHANNELS)[number];

/** The periods of C7's third filter, in days; 0 = everything. */
export const AUDIT_PERIODS = [1, 7, 30, 90, 0] as const;

/** The register's filters from the URL: person, origin, period (7 days unless chosen). */
export function auditFilter(params: Record<string, string | string[] | undefined>) {
  const one = (k: string) => {
    const v = params[k];
    return typeof v === "string" ? v : "";
  };
  const channel = AUDIT_CHANNELS.find((c) => c === one("origin"));
  const days = Number(one("days") || 7);
  return {
    actorId: one("who") || undefined,
    channel,
    days: (AUDIT_PERIODS as readonly number[]).includes(days) ? days : 7,
  };
}

type T = (key: string, values?: Record<string, string | number>) => string;

const str = (x: unknown) => (typeof x === "string" ? x : typeof x === "number" ? String(x) : "");

/**
 * "What" of an entry (board C7: "ha proposto una modifica", "ha creato il preventivo"), from its
 * stable action code and details. An action the UI does not know yet shows its code.
 */
export function auditWhat(r: AuditRow, t: T, roleLabel: (role: string) => string, short = false): string {
  const d = r.details;
  // A phone's list (C7 phone) says it short, naming the object in the line: "ha accettato R-07", "ha letto TB-120".
  if (short) {
    const object = auditSubject(r, t).split(" ")[0] ?? "";
    switch (r.action) {
      case "proposal.accepted":
      case "proposal.rejected":
        return t(`whatShort.${r.action.replace(".", "_")}`, { id: str(d.proposal) });
      case "quote.created":
      case "model.read":
        return t(`whatShort.${r.action.replace(".", "_")}`, { object });
      case "member.role":
        return t("whatShort.member_role", { name: str(d.name) });
    }
  }
  switch (r.action) {
    case "model.change":
      return r.channel === "eve" ? t("what.proposed") : t("what.changed");
    case "model.published":
      return t("what.published", { version: str(d.version) });
    case "model.discarded":
      return t("what.discarded", { count: Number(d.changes) || 0 });
    case "model.imported":
      return t("what.imported", { count: Number(d.changes) || 0 });
    case "model.deprecated":
      return t("what.deprecated", { version: str(d.version), from: str(d.from), by: str(d.replacedBy) });
    case "site_request.status":
      return t("what.site_request_status");
    case "quote.status":
      return t(`what.quote_${str(d.kind) || "sent"}`);
    case "member.role":
      return t("what.member_role", { name: str(d.name), role: roleLabel(str(d.role)) });
    case "member.sessions_closed":
    case "organization.transferred":
      return t(`what.${r.action.replace(".", "_")}`, { name: str(d.name) });
    case "proposal.accepted":
    case "proposal.rejected":
      return t(`what.${r.action.replace(".", "_")}`, { id: str(d.proposal) });
    case "test.saved":
    case "test.deleted":
      return t(`what.${r.action.replace(".", "_")}`, { test: str(d.test) });
    case "model.undo":
    case "model.redo":
    case "model.review_requested":
    case "model.approved":
    case "model.rejected":
    case "model.read":
    case "product.created":
    case "configurator.created":
    case "product.archived":
    case "product.restored":
    case "configurator.archived":
    case "configurator.restored":
    case "configurator.deleted":
    case "configuration.saved":
    case "quote.created":
    case "customer.created":
    case "customer.updated":
    case "price_list.created":
    case "price_list.published":
    case "price_list.deleted":
    case "data_table.created":
    case "data_table.saved":
    case "member.invited":
    case "member.removed":
    case "api_key.created":
    case "api_key.revoked":
    case "agent.authorized":
    case "agent.revoked":
    case "impersonation.start":
    case "impersonation.end":
    case "webhook.created":
    case "webhook.updated":
    case "webhook.deleted":
    case "organization.updated":
    case "pack.removed":
    case "brand.changed":
    case "ai_key.set":
    case "ai_key.removed":
      return t(`what.${r.action.replace(".", "_")}`);
    case "pack.installed":
    case "pack.updated":
      return t(`what.${r.action.replace(".", "_")}`, { version: String(d.version ?? "") });
    case "capability.changed":
      return t(r.details.enabled ? "what.capability_on" : "what.capability_off", {
        capability: str(r.details.capability).toUpperCase().replace("EVE", "eve"),
      });
    case "tenant.changed":
      return t(r.details.status === "suspended" ? "what.tenant_suspended" : "what.tenant_changed");
    default:
      return r.action;
  }
}

/** "Su cosa" (C7: "PB-300 · bozza #14", "TB-120 v7", "PR-2026-0412", "Membri"). */
export function auditSubject(r: AuditRow, t: T): string {
  const d = r.details;
  if (r.subjectType === "product") {
    const code = typeof d.key === "string" ? productCode(d.key) : (r.subjectLabel ?? "");
    if (r.action === "model.published" || r.action === "model.deprecated" || r.action === "model.read")
      return d.version !== undefined ? `${code} v${str(d.version)}` : code;
    return d.draft !== undefined ? `${code} · ${t("draft", { number: str(d.draft) })}` : code;
  }
  // A support access: whose account, and why (the reason the operator gave, which the dialog promises to show).
  if (r.action === "impersonation.start" || r.action === "impersonation.end") {
    const who = r.subjectLabel ?? t("subjects.members");
    return typeof d.reason === "string" && d.reason ? `${who} · ${d.reason}` : who;
  }
  if (r.subjectType === "member") return t("subjects.members");
  if (r.subjectType === "organization") return t("subjects.organization");
  return r.subjectLabel ?? "";
}

/** Where the entry was made from (board C29): the session's device and masked address, when recorded. */
export function auditSource(r: AuditRow): { device?: string; ip?: string } {
  const s = r.details.source as { device?: unknown; ip?: unknown } | undefined;
  return {
    ...(typeof s?.device === "string" ? { device: s.device } : {}),
    ...(typeof s?.ip === "string" ? { ip: s.ip } : {}),
  };
}

/** Does the short phrase already name the object? Then a phone's second line leaves it out. */
export const auditShortNamesObject = (r: AuditRow) => ["quote.created", "model.read"].includes(r.action);

/** A phone's second line (board C7): the object, a proposal's by its product alone (the phrase names the proposal). */
export function auditShortSubject(r: AuditRow, t: T): string {
  if (auditShortNamesObject(r)) return "";
  if (r.action.startsWith("proposal.") && typeof r.details.key === "string") return productCode(r.details.key);
  return auditSubject(r, t);
}

/** The change an entry carries (C29 "Modifica"): its kind (added, removed, changed) and one line about it. */
export function auditChange(r: AuditRow): { op: "added" | "removed" | "changed"; text: string } | null {
  const c = r.details.command as Record<string, unknown> | undefined;
  if (!c || typeof c.type !== "string") return null;
  const [kind = "", op = ""] = c.type.split(".");
  const kindOf = op === "add" ? "added" : op === "remove" ? "removed" : "changed";
  const inner = (c[kind] ?? c.rule ?? c.constraint) as { id?: string; label?: string } | undefined;
  const id = inner?.id ?? (typeof c.id === "string" ? c.id : typeof c.label === "string" ? c.label : "");
  const prefix = r.action === "model.undo" ? "↶ " : r.action === "model.redo" ? "↷ " : "";
  return { op: kindOf, text: `${prefix}${kind} ${id}`.trim() };
}
