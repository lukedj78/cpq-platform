import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@cpq-platform/ui/components/card";
import { getTranslations } from "next-intl/server";
import { SignInForm } from "./_components/sign-in-form";

/** Wireframes B1–B3: email, then the 6-digit code; passkey as the alternative. */
export default async function SignInPage() {
  const t = await getTranslations("SignIn");
  return (
    <main className="flex min-h-svh items-center justify-center bg-canvas px-4 py-12">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle>{t("title")}</CardTitle>
          <CardDescription>{t("description")}</CardDescription>
        </CardHeader>
        <CardContent>
          <SignInForm />
        </CardContent>
      </Card>
    </main>
  );
}
