"use client";

import { Alert, AlertAction, AlertTitle } from "@cpq-platform/ui/components/alert";
import { Button } from "@cpq-platform/ui/components/button";
import { Icon } from "@cpq-platform/ui/components/icon";
import { useTranslations } from "next-intl";
import { createContext, type ReactNode, use, useTransition } from "react";
import { useRouter } from "@/i18n/navigation";
import { endImpersonationAction } from "./impersonation-actions";

export type ImpersonationBannerProps = {
  name: string;
  organization: string;
  ticket: string | null;
  readOnly: boolean;
  minutesLeft: number;
};

const ImpersonationContext = createContext<ImpersonationBannerProps | null>(null);

/** The support access this session is, from the app's layout to its frame (board Z13); null outside one. */
export function ImpersonationProvider({
  value,
  children,
}: {
  value: ImpersonationBannerProps | null;
  children: ReactNode;
}) {
  return <ImpersonationContext.Provider value={value}>{children}</ImpersonationContext.Provider>;
}

export function useImpersonation() {
  return use(ImpersonationContext);
}

/**
 * Board Z13: while an operator uses someone's account, a line across the top of every page says whose, why, how and
 * for how long, and ends it. Ending gives the operator their own session back, on the person's page in the console.
 */
export function ImpersonationBanner({ name, organization, ticket, readOnly, minutesLeft }: ImpersonationBannerProps) {
  const t = useTranslations("Impersonation");
  const router = useRouter();
  const [pending, start] = useTransition();
  const mode = readOnly ? t("readOnly") : t("full");
  const end = () =>
    start(async () => {
      const r = await endImpersonationAction();
      router.replace(r.ok ? `/platform/users/${r.userId}` : "/platform/users");
      router.refresh();
    });
  return (
    <Alert variant="ink" appearance="solid" size="banner" role="status">
      <Icon name="user" />
      <AlertTitle>
        <span className="max-md:hidden">
          {t.rich("desktop", {
            name,
            organization,
            ticket: ticket ?? "",
            hasTicket: ticket ? "yes" : "no",
            mode,
            minutes: minutesLeft,
            b: (chunks) => <b className="font-label">{chunks}</b>,
            m: (chunks) => <span className="font-mono">{chunks}</span>,
          })}
        </span>
        <span className="md:hidden">{t("phone", { name, mode, minutes: minutesLeft })}</span>
      </AlertTitle>
      <AlertAction>
        <Button variant="outline" size="xs" disabled={pending} onClick={end} className="max-md:hidden">
          {t("end")}
        </Button>
        <Button variant="outline" size="sm" disabled={pending} onClick={end} className="md:hidden">
          {t("endShort")}
        </Button>
      </AlertAction>
    </Alert>
  );
}
