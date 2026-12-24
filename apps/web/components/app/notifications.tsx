"use client";

import type { NotificationView } from "@cpq-platform/services";
import { Button } from "@cpq-platform/ui/components/button";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@cpq-platform/ui/components/empty";
import type { Gap } from "@cpq-platform/ui/components/gap";
import { Icon, type IconName } from "@cpq-platform/ui/components/icon";
import { Item, ItemContent, ItemDescription, ItemGroup, ItemMedia, ItemTitle } from "@cpq-platform/ui/components/item";
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from "@cpq-platform/ui/components/popover";
import {
  SegmentedControl,
  SegmentedControlIndicator,
  SegmentedControlItem,
} from "@cpq-platform/ui/components/segmented-control";
import { Skeleton } from "@cpq-platform/ui/components/skeleton";
import { useLocale, useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import {
  loadNotificationsAction,
  markNotificationsReadAction,
  type NotificationList,
} from "@/app/[locale]/(app)/app/notifications/actions";
import { Link, useRouter } from "@/i18n/navigation";
import { lately } from "@/lib/time";

const looks: Record<NotificationView["kind"], { icon: IconName; tone: "ai" | "info" | "warning" | "danger" }> = {
  eve_done: { icon: "sparkles", tone: "ai" },
  proposal_pending: { icon: "sparkles", tone: "ai" },
  site_request: { icon: "inbox", tone: "info" },
  access_requested: { icon: "user-key", tone: "info" },
  review_requested: { icon: "shield-check", tone: "warning" },
  webhook_failing: { icon: "webhook", tone: "danger" },
};

/** Where a notice leads: to what it is about, or to the page it is dealt with on. */
function target(n: NotificationView): string {
  switch (n.kind) {
    case "review_requested":
      return `/app/products/${n.details.productId}/versions`;
    case "site_request":
      return `/app/requests?id=${n.details.requestId}`;
    case "webhook_failing":
      return "/app/settings/webhooks";
    case "access_requested":
      return `/app/settings/members/${n.details.memberId}`;
    default:
      return n.details.productId ? `/app/products/${n.details.productId}` : "/app/eve";
  }
}

/** A notice's two lines, in the reader's language. */
function useWords() {
  const t = useTranslations("Notifications");
  const roles = useTranslations("Roles");
  return (n: NotificationView): { title: string; detail: string } => {
    switch (n.kind) {
      case "review_requested":
        return { title: t("reviewRequested"), detail: t("reviewDetail", n.details) };
      case "site_request":
        return { title: t("siteRequest"), detail: `${n.details.name} · ${n.details.product}` };
      case "eve_done":
        return {
          title: t("eveDone", { work: n.details.work, subject: n.details.subject }),
          detail: n.details.product
            ? t("proposalsFor", { count: n.details.proposals, product: n.details.product })
            : t("proposals", { count: n.details.proposals }),
        };
      case "proposal_pending":
        return {
          title: t("proposalPending"),
          detail: [n.details.subject, n.details.product].filter(Boolean).join(" · "),
        };
      case "webhook_failing":
        return { title: t("webhookFailing"), detail: n.details.host };
      case "access_requested":
        return {
          title: t("accessRequested", { name: n.details.name }),
          detail: t("accessDetail", { needed: roles(n.details.needed), role: roles(n.details.role) }),
        };
    }
  };
}

function Rows({ rows, gap, onOpen }: { rows: NotificationView[]; gap: Gap; onOpen?: (() => void) | undefined }) {
  const t = useTranslations("Notifications");
  const words = useWords();
  const locale = useLocale();
  if (rows.length === 0)
    return (
      <Empty size="sm">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <Icon name="bell" />
          </EmptyMedia>
          <EmptyTitle>{t("emptyTitle")}</EmptyTitle>
          <EmptyDescription>{t("emptyText")}</EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  return (
    <ItemGroup gap={gap}>
      {rows.map((n) => {
        const { title, detail } = words(n);
        const { icon, tone } = looks[n.kind];
        return (
          <Item
            key={n.id}
            size="notice"
            data-read={n.read ? "" : undefined}
            render={
              <Link
                href={target(n)}
                onClick={() => {
                  if (!n.read) void markNotificationsReadAction(n.id);
                  onOpen?.();
                }}
              />
            }
          >
            <ItemMedia variant="soft" tone={tone} aria-hidden="true">
              <Icon name={icon} />
            </ItemMedia>
            <ItemContent gap={0}>
              <ItemTitle>
                {title}
                {n.read ? null : <span className="sr-only">{t("unread")}</span>}
              </ItemTitle>
              <ItemDescription>{detail}</ItemDescription>
            </ItemContent>
            <time
              dateTime={new Date(n.at).toISOString()}
              suppressHydrationWarning
              className="text-caption text-muted-foreground"
            >
              {lately(new Date(n.at), locale)}
            </time>
          </Item>
        );
      })}
    </ItemGroup>
  );
}

/** Board C21's list: everything, or what waits for the person. */
export function NotificationTabs({
  list,
  gap,
  onOpen,
  className,
}: {
  list: NotificationList;
  gap: Gap;
  onOpen?: () => void;
  className?: string;
}) {
  const t = useTranslations("Notifications");
  const [view, setView] = useState<"all" | "toDo">("all");
  return (
    <div className={className}>
      <SegmentedControl<"all" | "toDo">
        value={view}
        onValueChange={(next) => next && setView(next)}
        aria-label={t("title")}
        className="flex"
      >
        <SegmentedControlItem value="all" className="flex-none">
          {t("all")}
        </SegmentedControlItem>
        <SegmentedControlItem value="toDo" className="flex-none">
          {t("toDo", { count: list.toDo.length })}
        </SegmentedControlItem>
        <SegmentedControlIndicator />
      </SegmentedControl>
      <div className={gap === 14 ? "mt-3.5" : "mt-1.5"}>
        <Rows rows={view === "all" ? list.latest : list.toDo} gap={gap} onOpen={onOpen} />
      </div>
    </div>
  );
}

export function MarkAllRead({ onDone }: { onDone?: () => void }) {
  const t = useTranslations("Notifications");
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <Button
      variant="link"
      disabled={pending}
      onClick={() =>
        start(async () => {
          if (!(await markNotificationsReadAction())) return;
          onDone?.();
          router.refresh();
        })
      }
    >
      {t("markAll")}
    </Button>
  );
}

/** Board C21: the header's bell. It reads the list each time it opens, so it is never older than the click. */
export function NotificationBell({ unread, readOnly }: { unread: number; readOnly: boolean }) {
  const t = useTranslations("Notifications");
  const [open, setOpen] = useState(false);
  const [list, setList] = useState<NotificationList | "failed" | null>(null);
  const load = () =>
    loadNotificationsAction().then(
      (next) => setList(next ?? "failed"),
      () => setList("failed"),
    );
  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) void load();
      }}
    >
      <PopoverTrigger variant="launcher" size="icon" aria-label={t("bell", { count: unread })}>
        <Icon name="bell" />
      </PopoverTrigger>
      <PopoverContent
        data-agent-hidden=""
        align="end"
        alignOffset={-3}
        sideOffset={6}
        padding="panel"
        gap={6}
        className="w-108.5 overflow-y-auto"
      >
        <div className="flex items-center justify-between">
          <PopoverTitle size="body">{t("title")}</PopoverTitle>
          {list && list !== "failed" && list.unread > 0 && !readOnly ? (
            <span className="text-label">
              <MarkAllRead onDone={load} />
            </span>
          ) : null}
        </div>
        {list === "failed" ? (
          <p role="alert" className="text-destructive">
            {t("failed")}
          </p>
        ) : list ? (
          <NotificationTabs list={list} gap={6} onOpen={() => setOpen(false)} />
        ) : (
          <div role="status" aria-label={t("loading")} className="grid gap-3 py-2">
            <Skeleton className="h-8.5" />
            <Skeleton className="h-12" />
            <Skeleton className="h-12" />
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}
