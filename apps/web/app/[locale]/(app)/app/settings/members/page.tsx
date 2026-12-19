import { headers } from "next/headers";
import { getFormatter, getTranslations } from "next-intl/server";
import { getAuth } from "@/lib/server/auth";
import { getServiceContext } from "@/lib/server/context";
import { MembersView } from "./_components/members-view";

/** Wireframes C2 (members and roles), C3 (invite), C26 (remove member). */
export default async function MembersPage() {
  const ctx = await getServiceContext();
  const t = await getTranslations("Members");
  const format = await getFormatter();
  const org = await getAuth().api.getFullOrganization({ headers: await headers() });
  const manage = ctx.role === "owner" || ctx.role === "admin";
  const members = (org?.members ?? []).map((m) => ({
    id: m.id,
    userId: m.userId,
    name: m.user.name || m.user.email,
    email: m.user.email,
    role: m.role,
  }));
  const invitations = (org?.invitations ?? [])
    .filter((i) => i.status === "pending")
    .map((i) => ({
      id: i.id,
      email: i.email,
      role: i.role ?? "sales",
      expires: format.dateTime(new Date(i.expiresAt), { dateStyle: "medium" }),
    }));
  return (
    <main className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-6 py-10">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-medium">{t("title")}</h1>
        <p className="text-muted-foreground">{t("description")}</p>
      </header>
      <MembersView members={members} invitations={invitations} currentUserId={ctx.userId} canManage={manage} />
    </main>
  );
}
