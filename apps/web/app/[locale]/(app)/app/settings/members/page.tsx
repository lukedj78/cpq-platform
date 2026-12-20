import { can, teamService } from "@cpq-platform/services";
import { headers } from "next/headers";
import { getLocale, getTranslations } from "next-intl/server";
import { FramePage } from "@/components/app/app-frame";
import { getAuth } from "@/lib/server/auth";
import { getServiceContext } from "@/lib/server/context";
import { getDb } from "@/lib/server/db";
import { ago } from "@/lib/time";
import { MembersView } from "./_components/members-view";

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase())
    .join("") || "?";

/** Wireframes C2 (members and roles), C3 (invite), C26 (remove member). */
export default async function MembersPage() {
  const ctx = await getServiceContext();
  const [t, locale] = await Promise.all([getTranslations("Members"), getLocale()]);
  const org = await getAuth().api.getFullOrganization({ headers: await headers() });
  const manage = ctx.role === "owner" || ctx.role === "admin";
  const seen = await teamService.lastActive(
    getDb(),
    ctx,
    (org?.members ?? []).map((m) => m.userId),
  );
  const now = Date.now();
  const when = (date: Date | undefined) =>
    !date ? t("never") : now - date.getTime() < 60_000 ? t("now") : ago(date, locale, now);
  const members = (org?.members ?? []).map((m) => ({
    id: m.id,
    userId: m.userId,
    name: m.user.name || m.user.email,
    initials: initials(m.user.name || m.user.email),
    email: m.user.email,
    role: m.role,
    // Whoever is looking at the page is using the app now.
    lastActive: m.userId === ctx.userId ? t("now") : when(seen.get(m.userId)),
  }));
  const invitations = (org?.invitations ?? [])
    .filter((i) => i.status === "pending")
    .map((i) => ({
      id: i.id,
      email: i.email,
      role: i.role ?? "sales",
      expires: ago(new Date(i.expiresAt), locale, now),
    }));
  return (
    <>
      <FramePage crumb={t("title")} title={t("title")} back="/app" />
      <MembersView
        members={members}
        invitations={invitations}
        currentUserId={ctx.userId}
        canManage={manage}
        canAudit={can(ctx, "audit:read")}
        isOwner={ctx.role === "owner"}
      />
    </>
  );
}
