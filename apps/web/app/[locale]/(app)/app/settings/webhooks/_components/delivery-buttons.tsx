"use client";

import { Button } from "@cpq-platform/ui/components/button";
import { FieldError } from "@cpq-platform/ui/components/field";
import { Icon } from "@cpq-platform/ui/components/icon";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { useRouter } from "@/i18n/navigation";
import { retryDeliveryAction } from "../actions";

/** Board C28: the request as a command, to send again by hand from a terminal. */
export function CopyCurl({ command }: { command: string }) {
  const t = useTranslations("WebhookDelivery");
  const [copied, setCopied] = useState(false);
  return (
    <Button
      variant="outline"
      onClick={async () => {
        await navigator.clipboard.writeText(command);
        setCopied(true);
      }}
    >
      <Icon name={copied ? "check" : "copy"} />
      {t(copied ? "copied" : "copyCurl")}
    </Button>
  );
}

/** Board C28 "Riprova ora": sends it again and shows how it went. */
export function RetryDelivery({ id, bar = false }: { id: string; bar?: boolean }) {
  const t = useTranslations("WebhookDelivery");
  const router = useRouter();
  const [pending, start] = useTransition();
  const [failed, setFailed] = useState(false);
  return (
    <>
      <Button
        size={bar ? "bar" : "default"}
        className="w-full"
        disabled={pending}
        onClick={() =>
          start(async () => {
            const r = await retryDeliveryAction(id);
            setFailed(!r.ok);
            router.refresh();
          })
        }
      >
        {bar ? null : <Icon name="refresh-cw" />}
        {t(pending ? "retrying" : "retry")}
      </Button>
      {failed ? <FieldError>{t("retryFailed")}</FieldError> : null}
    </>
  );
}
