"use client";

import { Button } from "@cpq-platform/ui/components/button";
import { Card, CardContent, CardTitle } from "@cpq-platform/ui/components/card";
import { DescriptionItem, DescriptionList } from "@cpq-platform/ui/components/description-list";
import { ResponsiveDialog } from "@cpq-platform/ui/components/responsive-dialog";
import { useTranslations } from "next-intl";
import { useState, useSyncExternalStore } from "react";
import { Link } from "@/i18n/navigation";

const KEY = "cookie-notice-read";
const listeners = new Set<() => void>();
const subscribe = (change: () => void) => {
  listeners.add(change);
  return () => listeners.delete(change);
};

/** A browser that keeps no memory (a private window) shows the notice again on the next page: it blocks nothing. */
function read() {
  try {
    return localStorage.getItem(KEY) !== null;
  } catch {
    return false;
  }
}

function dismiss() {
  try {
    localStorage.setItem(KEY, "1");
  } catch {
    // Nothing to keep it in: see read().
  }
  for (const change of listeners) change();
}

const cookies = ["access", "language", "sidebar"] as const;

/**
 * Board A11. The site and the app use technical cookies only, so there is nothing to consent to: the notice informs,
 * stays out of the way and is shown until read. A cookie that is not technical turns this into a request for consent.
 */
export function CookieNotice() {
  const t = useTranslations("Cookies");
  // The server can't know: it draws the page without the notice.
  const hidden = useSyncExternalStore(subscribe, read, () => true);
  const [open, setOpen] = useState(false);
  const [closed, setClosed] = useState(false);
  if (hidden || closed) return null;
  return (
    <>
      <Card size="notice" role="region" aria-label={t("label")}>
        <CardTitle size="body" render={(props) => <h2 {...props} />}>
          {t("label")}
        </CardTitle>
        <CardContent>
          <p className="text-ink-quiet">{t("text")}</p>
        </CardContent>
        <div className="flex gap-2 max-md:flex-row-reverse">
          <Button
            className="max-md:min-h-11.5 max-md:flex-1"
            onClick={() => {
              dismiss();
              setClosed(true);
            }}
          >
            {t("ok")}
          </Button>
          <Button variant="site-quiet" className="max-md:min-h-11.5 max-md:flex-1" onClick={() => setOpen(true)}>
            {t("which")}
          </Button>
        </div>
      </Card>
      <ResponsiveDialog
        open={open}
        onOpenChange={setOpen}
        title={t("dialogTitle")}
        footer={
          <>
            <Button variant="outline" render={<Link href="/legal/cookies" onClick={() => setOpen(false)} />}>
              {t("policy")}
            </Button>
            <Button onClick={() => setOpen(false)}>{t("close")}</Button>
          </>
        }
      >
        <DescriptionList gap={0}>
          {cookies.map((key) => (
            <DescriptionItem key={key} term={t(key)} mono={false}>
              {t(`${key}Value`)}
            </DescriptionItem>
          ))}
        </DescriptionList>
      </ResponsiveDialog>
    </>
  );
}
