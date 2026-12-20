import { getLocale } from "next-intl/server";
import { redirect } from "@/i18n/navigation";

/** Tenants (P1) are not built yet: the console opens on its users. */
export default async function PlatformHome() {
  return redirect({ href: "/platform/users", locale: await getLocale() });
}
