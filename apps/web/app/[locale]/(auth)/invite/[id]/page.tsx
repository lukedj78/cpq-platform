import { isOrgRole } from "@cpq-platform/auth/permissions";
import { Badge } from "@cpq-platform/ui/components/badge";
import { Item, ItemContent, ItemDescription, ItemTitle } from "@cpq-platform/ui/components/item";
import { headers } from "next/headers";
import { getTranslations } from "next-intl/server";
import { AuthHeading } from "@/components/auth/auth-heading";
import { AuthShell } from "@/components/auth/auth-shell";
import { getAuth } from "@/lib/server/auth";
import { AcceptInvitation } from "./_components/accept-invitation";

/** Wireframe B4: who invites you, where and as what; then accept. Signed out: sign in first, then come back. */
export default async function InvitePage({ params }: PageProps<"/[locale]/invite/[id]">) {
  const requestHeaders = await headers(); // first: makes the route dynamic before the database is touched
  const { id } = await params;
  const t = await getTranslations("Invite");
  const roles = await getTranslations("Roles");
  const auth = getAuth();
  const session = await auth.api.getSession({ headers: requestHeaders });

  if (!session)
    return (
      <AuthShell>
        <AuthHeading title={t("joinTitle")} description={t("signInFirst")} />
        <AcceptInvitation id={id} signedIn={false} />
      </AuthShell>
    );
  const invitation = await auth.api.getInvitation({ query: { id }, headers: requestHeaders }).catch(() => null);
  if (invitation?.status !== "pending")
    return (
      <AuthShell>
        <AuthHeading title={t("expiredTitle")} description={t("invalid")} />
      </AuthShell>
    );
  const role = invitation.role && isOrgRole(invitation.role) ? roles(invitation.role) : invitation.role;
  const sameUser = invitation.email.toLowerCase() === session.user.email.toLowerCase();
  return (
    <AuthShell>
      <Item variant="outline">
        <ItemContent>
          <ItemTitle>{invitation.organizationName}</ItemTitle>
          <ItemDescription>
            {t("invitedBy", { inviter: invitation.inviterEmail })} <Badge variant="secondary">{role}</Badge>
          </ItemDescription>
        </ItemContent>
      </Item>
      <AuthHeading
        title={t("joinTitle")}
        description={
          sameUser ? t("forEmail", { email: invitation.email }) : t("wrongUser", { email: invitation.email })
        }
      />
      {sameUser ? <AcceptInvitation id={id} signedIn /> : null}
    </AuthShell>
  );
}
