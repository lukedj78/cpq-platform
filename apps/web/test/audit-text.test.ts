import type { AuditRow } from "@cpq-platform/services";
import { describe, expect, it } from "vitest";
import { auditSubject, auditWhat } from "../lib/audit-text";

const t = (key: string, values?: Record<string, string | number>) =>
  values ? `${key} ${JSON.stringify(values)}` : key;
const row = (r: Partial<AuditRow>): AuditRow => ({
  id: "a1",
  at: new Date(),
  actorId: "op",
  channel: "platform",
  action: "impersonation.start",
  subjectType: "member",
  subjectId: "u1",
  subjectLabel: null,
  details: {},
  ...r,
});

describe("the register's words for the platform's actions", () => {
  it("names whose account a support access entered, and why", () => {
    expect(auditSubject(row({ subjectLabel: "Marco Bianchi", details: { reason: "Ticket #491" } }), t)).toBe(
      "Marco Bianchi · Ticket #491",
    );
    expect(auditSubject(row({ action: "impersonation.end", subjectLabel: "Marco Bianchi" }), t)).toBe("Marco Bianchi");
    expect(auditSubject(row({}), t)).toBe("subjects.members");
  });

  it("says which function the platform switched, and a suspension", () => {
    expect(
      auditWhat(row({ action: "capability.changed", details: { capability: "api", enabled: false } }), t, (r) => r),
    ).toBe('what.capability_off {"capability":"API"}');
    expect(auditWhat(row({ action: "tenant.changed", details: { status: "suspended" } }), t, (r) => r)).toBe(
      "what.tenant_suspended",
    );
  });
});
