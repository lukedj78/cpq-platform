import { notificationService } from "@cpq-platform/services";
import { PageHeader } from "@cpq-platform/ui/components/page-header";
import { getTranslations } from "next-intl/server";
import { FramePage } from "@/components/app/app-frame";
import { getServiceContext } from "@/lib/server/context";
import { getDb } from "@/lib/server/db";
import { NotificationPreferences } from "./_components/notification-preferences";

/** Board C22: which events reach the person, in the app and by email. For everybody in the organization. */
export default async function NotificationPreferencesPage() {
  const ctx = await getServiceContext();
  const [t, profile, preferences] = await Promise.all([
    getTranslations("NotificationPreferences"),
    getTranslations("Profile"),
    notificationService.preferences(getDb(), ctx),
  ]);
  return (
    <main className="flex flex-1 flex-col gap-6 px-10 py-8 max-md:gap-3.5 max-md:p-4">
      <FramePage
        crumb={[{ label: profile("title"), href: "/app/profile" }, t("title")]}
        title={t("title")}
        back="/app/profile"
      />
      <PageHeader className="max-md:hidden" title={t("title")} description={t("description")} />
      <NotificationPreferences initial={preferences} readOnly={ctx.readOnly ?? false} />
    </main>
  );
}
