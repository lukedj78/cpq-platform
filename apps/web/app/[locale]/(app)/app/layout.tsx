import { headers } from "next/headers";
import { getLocale } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import { getAuth } from "@/lib/server/auth";

/** Server-side gate for the app area: no session, no page (the proxy only handles locales). */
export default async function AppLayout({ children }: LayoutProps<"/[locale]/app">) {
  const requestHeaders = await headers(); // first: makes the route dynamic before the database is touched
  const session = await getAuth().api.getSession({ headers: requestHeaders });
  if (!session) redirect({ href: "/sign-in", locale: await getLocale() });
  return <div className="min-h-svh bg-canvas">{children}</div>;
}
