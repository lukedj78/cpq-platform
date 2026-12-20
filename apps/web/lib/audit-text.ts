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
export function auditWhat(r: AuditRow, t: T, roleLabel: (role: string) => string): string {
  const d = r.details;
  switch (r.action) {
    case "model.change":
      return r.channel === "eve" ? t("what.proposed") : t("what.changed");
    case "model.published":
      return t("what.published", { version: str(d.version) });
    case "quote.status":
      return t(`what.quote_${str(d.kind) || "sent"}`);
    case "member.role":
      return t("what.member_role", { name: str(d.name), role: roleLabel(str(d.role)) });
    case "proposal.accepted":
    case "proposal.rejected":
      return t(`what.${r.action.replace(".", "_")}`, { id: str(d.proposal) });
    case "test.saved":
    case "test.deleted":
      return t(`what.${r.action.replace(".", "_")}`, { test: str(d.test) });
    case "model.undo":
    case "model.review_requested":
    case "model.approved":
    case "model.rejected":
    case "model.read":
    case "product.created":
    case "configurator.created":
    case "configuration.saved":
    case "quote.created":
    case "member.invited":
    case "member.removed":
    case "impersonation.start":
    case "impersonation.end":
      return t(`what.${r.action.replace(".", "_")}`);
    default:
      return r.action;
  }
}

/** "Su cosa" (C7: "PB-300 · bozza #14", "TB-120 v7", "PR-2026-0412", "Membri"). */
export function auditSubject(r: AuditRow, t: T): string {
  const d = r.details;
  if (r.subjectType === "product") {
    const code = typeof d.key === "string" ? productCode(d.key) : (r.subjectLabel ?? "");
    if (r.action === "model.published" || r.action === "model.read")
      return d.version !== undefined ? `${code} v${str(d.version)}` : code;
    return d.draft !== undefined ? `${code} · ${t("draft", { number: str(d.draft) })}` : code;
  }
  if (r.subjectType === "member") return t("subjects.members");
  if (r.subjectType === "organization") return t("subjects.organization");
  return r.subjectLabel ?? "";
}

/** One line for the change an entry carries (C29 "Modifica"): + added, − removed, ~ changed. */
export function auditChange(r: AuditRow): string | null {
  const c = r.details.command as Record<string, unknown> | undefined;
  if (!c || typeof c.type !== "string") return null;
  const [kind = "", op = ""] = c.type.split(".");
  const sign = op === "add" ? "+" : op === "remove" ? "−" : "~";
  const inner = (c[kind] ?? c.rule ?? c.constraint) as { id?: string; label?: string } | undefined;
  const id = inner?.id ?? (typeof c.id === "string" ? c.id : typeof c.label === "string" ? c.label : "");
  const prefix = r.action === "model.undo" ? "↶ " : "";
  return `${prefix}${sign} ${kind} ${id}`.trim();
}
