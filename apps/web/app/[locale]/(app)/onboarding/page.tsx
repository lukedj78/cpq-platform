import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@cpq-platform/ui/components/card";
import { headers } from "next/headers";
import { getLocale, getTranslations } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import { getAuth } from "@/lib/server/auth";
import { CreateOrganizationForm, OrganizationChooser } from "./_components/onboarding-forms";

/** Wireframes B5 (create organization) and B10 (choose organization). */
export default async function OnboardingPage() {
  const requestHeaders = await headers(); // first: makes the route dynamic before the database is touched
  const t = await getTranslations("Onboarding");
  const auth = getAuth();
  const session = await auth.api.getSession({ headers: requestHeaders });
  if (!session) return redirect({ href: "/sign-in", locale: await getLocale() });
  const organizations = await auth.api.listOrganizations({ headers: requestHeaders });
  return (
    <main className="flex min-h-svh items-center justify-center bg-canvas px-4 py-12">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle>{organizations.length ? t("chooseTitle") : t("title")}</CardTitle>
          <CardDescription>{t("description")}</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col gap-6">
            {organizations.length ? (
              <OrganizationChooser organizations={organizations.map((o) => ({ id: o.id, name: o.name }))} />
            ) : null}
            <CreateOrganizationForm separated={organizations.length > 0} />
          </div>
        </CardContent>
      </Card>
    </main>
  );
}
