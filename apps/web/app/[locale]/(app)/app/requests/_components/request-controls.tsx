"use client";

import { Alert, AlertDescription } from "@cpq-platform/ui/components/alert";
import { Button } from "@cpq-platform/ui/components/button";
import { Icon } from "@cpq-platform/ui/components/icon";
import { SegmentedControl, SegmentedControlItem } from "@cpq-platform/ui/components/segmented-control";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { useRouter } from "@/i18n/navigation";
import { quoteRequestAction, setRequestStatusAction } from "../actions";

type View = "new" | "handled" | "archived";

/** G8's three lists: new, handled, archived; the choice lives in the URL. */
export function RequestViews({ view, labels }: { view: View; labels: Record<View, string> }) {
  const t = useTranslations("SiteRequests");
  const router = useRouter();
  return (
    <SegmentedControl<View>
      size="sm"
      aria-label={t("views")}
      value={view}
      onValueChange={(value) =>
        router.replace(value && value !== "new" ? `/app/requests?view=${value}` : "/app/requests")
      }
    >
      {(Object.keys(labels) as View[]).map((key) => (
        <SegmentedControlItem key={key} value={key}>
          {labels[key]}
        </SegmentedControlItem>
      ))}
    </SegmentedControl>
  );
}

/** G8's actions on a request: archive it (or bring it back), and make a quote from it. */
export function RequestActions({ id, status, size }: { id: string; status: View; size?: "bar" }) {
  const t = useTranslations("SiteRequests");
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const archived = status === "archived";
  const archive = () =>
    start(async () => {
      const r = await setRequestStatusAction(id, archived ? "new" : "archived");
      setError(r.ok ? null : t("errors.generic"));
    });
  const quote = () =>
    start(async () => {
      const r = await quoteRequestAction(id);
      if (r.ok && r.quoteId) router.push(`/app/quotes/${r.quoteId}`);
      else setError(t(!r.ok && r.code === "invalid" ? "errors.incomplete" : "errors.generic"));
    });
  return (
    <>
      <Button variant="outline" size={size} disabled={pending} onClick={archive}>
        <Icon name={archived ? "inbox" : "archive"} />
        {archived ? t("restore") : t("archive")}
      </Button>
      <Button size={size} disabled={pending} onClick={quote}>
        <Icon name="file-text" />
        {t("createQuote")}
      </Button>
      {error ? (
        <Alert variant="destructive" live className="basis-full">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}
    </>
  );
}
