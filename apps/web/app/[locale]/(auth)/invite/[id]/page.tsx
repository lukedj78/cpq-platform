import { isOrgRole } from "@cpq-platform/auth/permissions";
import { teamService } from "@cpq-platform/services";
import { Avatar, AvatarFallback } from "@cpq-platform/ui/components/avatar";
import { Badge } from "@cpq-platform/ui/components/badge";
import { Item, ItemContent } from "@cpq-platform/ui/components/item";
import { headers } from "next/headers";
import { getTranslations } from "next-intl/server";
import { AuthHeading } from "@/components/auth/auth-heading";
import { AuthShell } from "@/components/auth/auth-shell";
import { ExpiredPage } from "@/components/system/expired-page";
import { initials } from "@/lib/initials";
import { getAuth } from "@/lib/server/auth";
import { getDb } from "@/lib/server/db";
import { AcceptInvitation } from "./_components/accept-invitation";

/**
 * Board B4: who invites you, where and as what, then accept. The link is the key: whoever has it sees the invitation,
 * and only a code sent to the invited address, or a session of that address, accepts it. An old one is board Z7.
 */
export default async function InvitePage({ params }: PageProps<"/[locale]/invite/[id]">) {
  const requestHeaders = await headers(); // first: makes the route dynamic before the database is touched
  const { id } = await params;
  const [t, roles, session, invitation] = await Promise.all([
    getTranslations("Invite"),
    getTranslations("Roles"),
    getAuth().api.getSession({ headers: requestHeaders }),
    teamService.openInvitation(getDb(), id),
  ]);
  if (!invitation) return <ExpiredPage invitation />;
  const role = isOrgRole(invitation.role) ? roles(invitation.role) : invitation.role;
  const sameUser = session?.user.email.toLowerCase() === invitation.email.toLowerCase();
  const named = sameUser && session?.user.name && session.user.name !== session.user.email ? session.user.name : "";
  return (
    <AuthShell>
      <Item variant="outline" size="invitation">
        <Avatar size="tile" tone="success" aria-hidden="true">
          <AvatarFallback>{initials(invitation.inviter)}</AvatarFallback>
        </Avatar>
        <ItemContent>
          <p>
            {t.rich("invitedBy", {
              inviter: invitation.inviter,
              organization: invitation.organization,
              b: (words) => <strong className="font-medium">{words}</strong>,
              role: () => <Badge variant="solid">{role}</Badge>,
            })}
          </p>
        </ItemContent>
      </Item>
      <AuthHeading
        title={t("joinTitle")}
        description={session && !sameUser ? t("wrongUser", { email: invitation.email }) : undefined}
      />
      {session && !sameUser ? null : (
        <AcceptInvitation id={id} email={invitation.email} name={named} signedIn={sameUser} />
      )}
    </AuthShell>
  );
}
