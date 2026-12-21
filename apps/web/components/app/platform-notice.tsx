"use client";

import { Alert, AlertTitle } from "@cpq-platform/ui/components/alert";
import { Icon } from "@cpq-platform/ui/components/icon";
import { createContext, type ReactNode, use } from "react";

const NoticeContext = createContext<string | null>(null);

/** Board P26's notice for every tenant, from the app's layout to its frame; null when there is none. */
export function PlatformNoticeProvider({ value, children }: { value: string | null; children: ReactNode }) {
  return <NoticeContext.Provider value={value}>{children}</NoticeContext.Provider>;
}

export function usePlatformNotice() {
  return use(NoticeContext);
}

/** Board P26 "Avviso per tutti": one line across the top of the app, in the warning tone (as board Z12's). */
export function PlatformNoticeBanner({ message }: { message: string }) {
  return (
    <Alert variant="warning" appearance="soft" size="banner" role="status">
      <Icon name="wrench" />
      <AlertTitle>{message}</AlertTitle>
    </Alert>
  );
}
