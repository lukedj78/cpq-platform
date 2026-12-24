"use client";

import { Button } from "@cpq-platform/ui/components/button";
import { Icon } from "@cpq-platform/ui/components/icon";
import { useFormatter, useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { SystemPage } from "@/components/system/system-page";
import { sendClientError } from "@/lib/send-client-error";

/**
 * Board Z2: something broke while drawing a page. The code is the one the server's log carries (Next's digest), so
 * whoever helps finds the error; one that broke in the browser is sent to the log from here, the page having caught it.
 */
export default function ErrorPage({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  const t = useTranslations("ErrorPage");
  const format = useFormatter();
  const [at] = useState(() => new Date());
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!error.digest) sendClientError("error", error);
  }, [error]);
  const stamp = `${error.digest ? `req ${error.digest} · ` : ""}${format.dateTime(at, { dateStyle: "medium", timeStyle: "short" })}`;
  return (
    <SystemPage
      icon="triangle-alert"
      eyebrow={t("eyebrow")}
      title={t("title")}
      text={t("text")}
      code="500"
      stamp={stamp}
      actions={
        <>
          <Button onClick={() => retry()}>
            <Icon name="rotate-cw" />
            {t("retry")}
          </Button>
          <Button
            variant="outline"
            onClick={() => {
              void navigator.clipboard?.writeText(stamp).then(() => setCopied(true));
            }}
          >
            <Icon name="copy" />
            {t(copied ? "copied" : "copy")}
          </Button>
        </>
      }
    />
  );
}
