import { notificationService } from "@cpq-platform/services";
import { PageHeader } from "@cpq-platform/ui/components/page-header";
import { getTranslations } from "next-intl/server";
import { FramePage } from "@/components/app/app-frame";
import { MarkAllRead, NotificationTabs } from "@/components/app/notifications";
import { getServiceContext } from "@/lib/server/context";
import { getDb } from "@/lib/server/db";

/** Board C21 on a phone: the bell's list as a page of its own, opened from the menu. */
export default async function NotificationsPage() {
  const ctx = await getServiceContext();
  const [t, list] = await Promise.all([getTranslations("Notifications"), notificationService.list(getDb(), ctx)]);
  return (
    <main className="flex flex-1 flex-col gap-6 px-10 py-8 max-md:gap-3.5 max-md:p-4">
      <FramePage crumb={t("title")} title={t("title")} back="/app" />
      <PageHeader className="max-md:hidden" title={t("title")} />
      <NotificationTabs list={list} gap={14} className="max-w-160" />
      {list.unread > 0 && !ctx.readOnly ? (
        <span className="flex">
          <MarkAllRead />
        </span>
      ) : null}
    </main>
  );
}
