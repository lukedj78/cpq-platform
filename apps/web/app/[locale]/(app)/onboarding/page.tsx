import { headers } from "next/headers";
import { getLocale, getTranslations } from "next-intl/server";
import { AuthHeading } from "@/components/auth/auth-heading";
import { AuthShell } from "@/components/auth/auth-shell";
import { redirect } from "@/i18n/navigation";
import { getAuth } from "@/lib/server/auth";
import { operator } from "@/lib/server/platform";
import { CreateOrganizationForm, OnboardingSteps, OrganizationChooser } from "./_components/onboarding-forms";

/** Wireframes B5 (create organization) and B10 (choose organization). */
export default async function OnboardingPage() {
  const requestHeaders = await headers(); // first: makes the route dynamic before the database is touched
  const t = await getTranslations("Onboarding");
  const auth = getAuth();
  const session = await auth.api.getSession({ headers: requestHeaders });
  if (!session) return redirect({ href: "/sign-in", locale: await getLocale() });
  const organizations = await auth.api.listOrganizations({ headers: requestHeaders });
  // An operator in no organization works in the console, not on a company of their own.
  if (!organizations.length && operator((session.user as { role?: string | null }).role))
    return redirect({ href: "/platform", locale: await getLocale() });
  return (
    <AuthShell>
      {organizations.length ? (
        <>
          <AuthHeading title={t("chooseTitle")} />
          <OrganizationChooser organizations={organizations.map((o) => ({ id: o.id, name: o.name }))} />
        </>
      ) : (
        <OnboardingSteps />
      )}
      <AuthHeading title={t("title")} description={t("description")} />
      <CreateOrganizationForm />
    </AuthShell>
  );
}
