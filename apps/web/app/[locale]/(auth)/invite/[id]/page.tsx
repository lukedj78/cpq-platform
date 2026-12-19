import { isOrgRole } from "@cpq-platform/auth/permissions";
import { Alert, AlertDescription } from "@cpq-platform/ui/components/alert";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@cpq-platform/ui/components/card";
import { headers } from "next/headers";
import { getTranslations } from "next-intl/server";
import { getAuth } from "@/lib/server/auth";
import { AcceptInvitation } from "./_components/accept-invitation";

/** Wireframe B4: accept an invitation. Signed out: sign in first, then come back here. */
export default async function InvitePage({ params }: PageProps<"/[locale]/invite/[id]">) {
  const requestHeaders = await headers(); // first: makes the route dynamic before the database is touched
  const { id } = await params;
  const t = await getTranslations("Invite");
  const roles = await getTranslations("Roles");
  const auth = getAuth();
  const session = await auth.api.getSession({ headers: requestHeaders });

  let body: React.ReactNode;
  let title = t("title", { organization: "" });
  let description: string | undefined;
  if (!session) {
    body = <AcceptInvitation id={id} signedIn={false} />;
  } else {
    const invitation = await auth.api.getInvitation({ query: { id }, headers: requestHeaders }).catch(() => null);
    if (invitation?.status !== "pending") {
      body = (
        <Alert variant="destructive">
          <AlertDescription>{t("invalid")}</AlertDescription>
        </Alert>
      );
    } else {
      title = t("title", { organization: invitation.organizationName });
      const role = invitation.role && isOrgRole(invitation.role) ? roles(invitation.role) : invitation.role;
      description = t("description", { inviter: invitation.inviterEmail, role: role ?? "" });
      body =
        invitation.email.toLowerCase() === session.user.email.toLowerCase() ? (
          <AcceptInvitation id={id} signedIn />
        ) : (
          <Alert variant="destructive">
            <AlertDescription>{t("wrongUser", { email: invitation.email })}</AlertDescription>
          </Alert>
        );
    }
  }
  return (
    <main className="flex min-h-svh items-center justify-center bg-canvas px-4 py-12">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle>{title}</CardTitle>
          {description ? <CardDescription>{description}</CardDescription> : null}
        </CardHeader>
        <CardContent>{body}</CardContent>
      </Card>
    </main>
  );
}
