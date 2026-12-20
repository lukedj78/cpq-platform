import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@cpq-platform/ui/components/card";
import { headers } from "next/headers";
import { getTranslations } from "next-intl/server";
import { getAuth } from "@/lib/server/auth";
import { AccountActions } from "./_components/account-actions";

export default async function AppHome() {
  const t = await getTranslations("App");
  const requestHeaders = await headers(); // first: makes the route dynamic before the database is touched
  const session = await getAuth().api.getSession({ headers: requestHeaders });
  const name = session?.user.name || session?.user.email || "";
  // The invitation to create a passkey is only for who has none yet: once one exists, the card goes away.
  const passkeys = session ? await getAuth().api.listPasskeys({ headers: requestHeaders }) : [];
  return (
    <main className="mx-auto flex max-w-3xl flex-col gap-6 px-6 py-12">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-medium">{t("title", { name })}</h1>
        <p className="text-muted-foreground">{t("description")}</p>
      </header>
      {passkeys.length === 0 && (
        <Card>
          <CardHeader>
            <CardTitle>{t("passkeyTitle")}</CardTitle>
            <CardDescription>{t("passkeyDescription")}</CardDescription>
          </CardHeader>
          <CardContent>
            <AccountActions />
          </CardContent>
        </Card>
      )}
    </main>
  );
}
