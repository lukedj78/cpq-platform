"use client";

import { Button } from "@cpq-platform/ui/components/button";
import { EmptyMedia } from "@cpq-platform/ui/components/empty";
import { FieldError } from "@cpq-platform/ui/components/field";
import { Icon } from "@cpq-platform/ui/components/icon";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { AuthHeading } from "@/components/auth/auth-heading";
import { Link, useRouter } from "@/i18n/navigation";
import { addPasskey } from "@/lib/add-passkey";
import { usePasskeySupport } from "@/lib/passkey-support";

export function CreatePasskey({ next }: { next: string }) {
  const t = useTranslations("CreatePasskey");
  const router = useRouter();
  const supported = usePasskeySupport();
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);
  // Nothing to offer in a browser without passkeys (board Z11).
  useEffect(() => {
    if (!supported) router.replace(next);
  }, [supported, router, next]);

  async function create() {
    setPending(true);
    setFailed(false);
    const result = await addPasskey();
    if (result === "added") return router.replace(next);
    setPending(false);
    setFailed(result !== "cancelled");
  }

  return (
    <>
      <EmptyMedia variant="tile" className="self-start">
        <Icon name="user-key" />
      </EmptyMedia>
      <AuthHeading title={t("title")} description={t("description")} />
      <Button size="lg" disabled={pending} onClick={() => void create()}>
        {pending ? t("creating") : t("create")}
      </Button>
      <Button size="lg" variant="ghost" render={<Link href={next} />}>
        {t("later")}
      </Button>
      {failed ? <FieldError>{t("error")}</FieldError> : null}
      <p className="text-label text-muted-foreground">{t("note")}</p>
    </>
  );
}
