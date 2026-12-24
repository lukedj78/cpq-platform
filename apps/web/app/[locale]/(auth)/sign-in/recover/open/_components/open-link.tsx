"use client";

import { authClient } from "@cpq-platform/auth/client";
import { Button } from "@cpq-platform/ui/components/button";
import { FieldError } from "@cpq-platform/ui/components/field";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { AuthHeading } from "@/components/auth/auth-heading";
import { useRouter } from "@/i18n/navigation";

/** The link's secret is after the address's #, so only this page reads it. A used or old one goes to board Z7. */
export function OpenLink() {
  const t = useTranslations("Recover");
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);

  async function open() {
    const token = window.location.hash.slice(1);
    if (!token) return router.replace("/expired");
    setPending(true);
    setFailed(false);
    const { data, error } = await authClient.magicLink.verify({ query: { token } });
    // A link that no longer works answers with a page, not with a session.
    if (!error && data && typeof data === "object" && data.session)
      return router.replace({ pathname: "/onboarding/passkey", query: { recovered: "1" } });
    if (!error) return router.replace("/expired");
    setPending(false);
    setFailed(true);
  }

  return (
    <>
      <AuthHeading title={t("openTitle")} description={t("openDescription")} />
      <Button size="lg" disabled={pending} onClick={() => void open()}>
        {pending ? t("opening") : t("open")}
      </Button>
      {failed ? <FieldError>{t("openError")}</FieldError> : null}
    </>
  );
}
