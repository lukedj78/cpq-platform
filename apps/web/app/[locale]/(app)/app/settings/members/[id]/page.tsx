import { type AuditRow, organizationSettingsService, teamService } from "@cpq-platform/services";
import { getLocale, getTranslations } from "next-intl/server";
import { FramePage } from "@/components/app/app-frame";
import { NoAccess } from "@/components/app/no-access";
import { auditSubject, auditWhat } from "@/lib/audit-text";
import { initials } from "@/lib/initials";
import { getServiceContext } from "@/lib/server/context";
import { getDb } from "@/lib/server/db";
import { found } from "@/lib/server/found";
import { onDay, since } from "@/lib/time";
import { MemberView } from "../_components/member-view";

/** The phrases that already name what they are about, so the line does not say it twice. */
const saidWhole = /^(proposal\.|member\.|organization\.|capability\.|tenant\.|test\.|impersonation\.)/;

/** Wireframe C25: a person's role, how they get in and what they did last. For owners and admins. */
export default async function MemberPage({ params }: PageProps<"/[locale]/app/settings/members/[id]">) {
  const { id } = await params;
  const ctx = await getServiceContext();
  if (ctx.role !== "owner" && ctx.role !== "admin")
    return <NoAccess role={ctx.role} needed="admin" support={ctx.readOnly ?? false} />;
  const db = getDb();
  const [t, audit, roles, locale, member] = await Promise.all([
    getTranslations("Members"),
    getTranslations("Audit"),
    getTranslations("Members.roles"),
    getLocale(),
    found(teamService.get(db, ctx, id)),
  ]);
  const owner = ctx.role === "owner";
  const [successors, organization] = owner
    ? await Promise.all([teamService.successors(db, ctx), organizationSettingsService.read(db, ctx)])
    : [[], null];
  const say = audit as unknown as (key: string, values?: Record<string, string | number>) => string;
  const line = (r: AuditRow) => {
    const what = auditWhat(r, say, (role) => (roles.has(role as "owner") ? roles(role as "owner") : role));
    const whole = `${what}${saidWhole.test(r.action) ? "" : ` ${auditSubject(r, say)}`}`.trim();
    return whole.charAt(0).toUpperCase() + whole.slice(1);
  };
  return (
    <>
      <FramePage
        crumb={[{ label: t("title"), href: "/app/settings/members" }, member.name]}
        title={member.name}
        detail={roles(member.role)}
        back="/app/settings/members"
      />
      <MemberView
        member={{
          id: member.id,
          name: member.name,
          initials: initials(member.name),
          email: member.email,
          role: member.role,
          since: new Intl.DateTimeFormat(locale, { dateStyle: "medium" }).format(member.since),
          passkeys: member.passkeys,
          lastActive: member.lastActive ? since(member.lastActive, locale) : t("never"),
          editable: member.editable,
        }}
        activity={member.activity.map((r) => ({ id: r.id, text: line(r), when: onDay(r.at, locale) }))}
        isOwner={owner}
        organization={organization?.name ?? ""}
        successors={successors}
      />
    </>
  );
}
