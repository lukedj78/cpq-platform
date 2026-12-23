import { readEnv } from "@cpq-platform/config";
import { Button } from "@cpq-platform/ui/components/button";
import { Item, ItemActions, ItemContent, ItemTitle } from "@cpq-platform/ui/components/item";
import { headers } from "next/headers";
import { getLocale, getTranslations } from "next-intl/server";
import { AuthHeading } from "@/components/auth/auth-heading";
import { AuthShell } from "@/components/auth/auth-shell";
import { Link, redirect } from "@/i18n/navigation";
import { getAuth } from "@/lib/server/auth";
import { operator } from "@/lib/server/platform";
import { CreateOrganizationForm, OrganizationChooser } from "./_components/onboarding-forms";
import { SetupSteps } from "./pack/_components/pack-chooser";

/**
 * Wireframes B5 (create organization) and B10 (choose organization). Who was invited and came in without the email's
 * link finds the invitation here, before they create an organization by mistake.
 */
export default async function OnboardingPage() {
  const requestHeaders = await headers(); // first: makes the route dynamic before the database is touched
  const t = await getTranslations("Onboarding");
  const auth = getAuth();
  const session = await auth.api.getSession({ headers: requestHeaders });
  if (!session) return redirect({ href: "/sign-in", locale: await getLocale() });
  const organizations = await auth.api.listOrganizations({ headers: requestHeaders });
  const now = new Date();
  const invitations = (await auth.api.listUserInvitations({ headers: requestHeaders }).catch(() => [])).filter(
    (i) => i.status === "pending" && new Date(i.expiresAt) > now,
  );
  // An operator in no organization works in the console, not on a company of their own.
  if (!organizations.length && !invitations.length && operator((session.user as { role?: string | null }).role))
    return redirect({ href: "/platform", locale: await getLocale() });
  return (
    <AuthShell>
      {invitations.length ? (
        <>
          <AuthHeading title={t("invitedTitle")} />
          <div className="flex flex-col gap-2">
            {invitations.map((i) => (
              <Item key={i.id} variant="outline">
                <ItemContent>
                  <ItemTitle>{i.organizationName}</ItemTitle>
                </ItemContent>
                <ItemActions>
                  <Button size="sm" variant="outline" render={<Link href={`/invite/${i.id}`} />}>
                    {t("openInvitation")}
                  </Button>
                </ItemActions>
              </Item>
            ))}
          </div>
        </>
      ) : null}
      {organizations.length ? (
        <>
          <AuthHeading title={t("chooseTitle")} />
          <OrganizationChooser organizations={organizations.map((o) => ({ id: o.id, name: o.name }))} />
        </>
      ) : (
        <SetupSteps current={0} />
      )}
      <AuthHeading title={t("title")} description={t("description")} />
      <CreateOrganizationForm host={new URL(readEnv().APP_URL).host} />
    </AuthShell>
  );
}
