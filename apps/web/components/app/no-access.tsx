"use client";

import type { Role } from "@cpq-platform/services";
import { Button } from "@cpq-platform/ui/components/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@cpq-platform/ui/components/empty";
import { Icon } from "@cpq-platform/ui/components/icon";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { requestAccessAction } from "@/app/[locale]/(app)/app/notifications/actions";
import { useRouter } from "@/i18n/navigation";
import { FramePage } from "./app-frame";

/**
 * Board Z3: a page the person's role does not open says which role does, and lets them ask the owners for it. In an
 * operator's support access there is nobody to ask: it is read-only, and says so. The settings hide their title and
 * sections round it (`data-no-access`, SettingsFrame).
 */
export function NoAccess({ role, needed, support }: { role: Role; needed: Role; support: boolean }) {
  const t = useTranslations("NoAccess");
  const roles = useTranslations("Roles");
  const router = useRouter();
  const [state, setState] = useState<"idle" | "asked" | "failed">("idle");
  const [pending, start] = useTransition();
  const ask = () =>
    start(async () => {
      const ok = await requestAccessAction(needed).catch(() => false);
      setState(ok ? "asked" : "failed");
    });
  return (
    <Empty data-no-access="" size="page" gap={18}>
      <FramePage title={t("phoneTitle")} />
      <EmptyHeader>
        <EmptyMedia variant="quiet">
          <Icon name="lock-circle" />
        </EmptyMedia>
        <EmptyTitle render={(props) => <h1 {...props} />}>
          <span className="max-md:hidden">{t("title")}</span>
          <span className="md:hidden">{t("titleShort")}</span>
        </EmptyTitle>
        <EmptyDescription>
          {support ? (
            t("support")
          ) : (
            <>
              <span className="max-md:hidden">{t("text", { role: roles(role), needed: roles(needed) })}</span>
              <span className="md:hidden">{t("textShort", { needed: roles(needed) })}</span>
            </>
          )}
        </EmptyDescription>
      </EmptyHeader>
      <EmptyContent gap={8}>
        <span className="flex gap-2">
          <Button
            variant="outline"
            className={support ? undefined : "max-md:hidden"}
            onClick={() => (window.history.length > 1 ? router.back() : router.push("/app"))}
          >
            {t("back")}
          </Button>
          {support ? null : (
            <Button disabled={pending || state === "asked"} onClick={ask}>
              {t("ask")}
            </Button>
          )}
        </span>
        {state === "idle" ? null : (
          <p
            role={state === "asked" ? "status" : "alert"}
            className={state === "failed" ? "text-destructive" : undefined}
          >
            {t(state)}
          </p>
        )}
      </EmptyContent>
    </Empty>
  );
}
