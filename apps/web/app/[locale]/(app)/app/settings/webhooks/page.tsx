import { can, webhookService } from "@cpq-platform/services";
import { getLocale, getTranslations } from "next-intl/server";
import { FramePage } from "@/components/app/app-frame";
import { NoAccess } from "@/components/app/no-access";
import { getServiceContext } from "@/lib/server/context";
import { getDb } from "@/lib/server/db";
import { WebhooksView } from "./_components/webhooks-view";

/** Board C6 (webhooks and deliveries; states E, Er; dialogs N and S). Owners and admins. */
export default async function WebhooksPage() {
  const ctx = await getServiceContext();
  if (!can(ctx, "webhook:manage")) return <NoAccess role={ctx.role} needed="admin" support={ctx.readOnly ?? false} />;
  const [t, locale, { endpoints, deliveries }] = await Promise.all([
    getTranslations("Webhooks"),
    getLocale(),
    webhookService.list(getDb(), ctx, { deliveries: 20 }),
  ]);
  const time = new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit", second: "2-digit" });
  const short = new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit" });
  const day = new Intl.DateTimeFormat(locale, { day: "numeric", month: "short" });
  // Grouped from four digits, as the board writes durations (1.204 ms).
  const number = new Intl.NumberFormat(locale, { useGrouping: "always" });
  const now = new Date();
  const yesterday = new Date(now.getTime() - 86_400_000);
  const since = (d: Date) =>
    d.toDateString() === now.toDateString()
      ? t("sinceToday", { time: short.format(d) })
      : d.toDateString() === yesterday.toDateString()
        ? t("sinceYesterday", { time: short.format(d) })
        : t("sinceDay", { day: day.format(d), time: short.format(d) });
  const host = (url: string) => new URL(url).host;
  // A long path keeps its first and last part (C6: https://hooks.zapier.com/…/8812).
  const shortUrl = (url: string) => {
    const u = new URL(url);
    const parts = u.pathname.split("/").filter(Boolean);
    return parts.length > 2 ? `${u.origin}/…/${parts.at(-1)}` : `${u.origin}${u.pathname === "/" ? "" : u.pathname}`;
  };
  // Within a day the time says enough (C6); older ones carry their day.
  const recent = (d: Date) => now.getTime() - d.getTime() < 86_400_000;
  const failing = endpoints.find((e) => e.failing);
  return (
    <>
      <FramePage crumb={t("title")} title={t("title")} back="/app" />
      <WebhooksView
        endpoints={endpoints.map((e) => ({
          id: e.id,
          url: shortUrl(e.url),
          host: host(e.url),
          events: [...e.events].sort().join(" · "),
          enabled: e.enabled,
          errors: e.failing?.count ?? 0,
        }))}
        deliveries={deliveries.map((d) => ({
          id: d.id,
          when: recent(d.createdAt)
            ? time.format(d.createdAt)
            : `${day.format(d.createdAt)} ${time.format(d.createdAt)}`,
          whenShort: time.format(d.createdAt),
          event: d.eventType,
          host: d.host,
          response:
            d.status === "pending" && d.attempts === 0
              ? null
              : d.responseStatus !== null
                ? String(d.responseStatus)
                : d.error?.toLowerCase().includes("timeout") || d.error?.toLowerCase().includes("aborted")
                  ? t("timeout")
                  : t("error"),
          ok: d.status === "delivered",
          duration: d.durationMs === null ? "—" : `${number.format(d.durationMs)} ms`,
        }))}
        alert={
          failing?.failing
            ? {
                endpointId: failing.id,
                title: t("failingTitle", {
                  name: failing.description || host(failing.url),
                  since: since(failing.failing.since),
                }),
                count: failing.failing.count,
              }
            : null
        }
      />
    </>
  );
}
