import { getLocale } from "next-intl/server";
import { redirect } from "@/i18n/navigation";

/** The console opens on its tenants (board P1). */
export default async function PlatformHome() {
  return redirect({ href: "/platform/tenants", locale: await getLocale() });
}
