"use client";

import { Button } from "@cpq-platform/ui/components/button";
import { FieldError } from "@cpq-platform/ui/components/field";
import { Icon } from "@cpq-platform/ui/components/icon";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { useRouter } from "@/i18n/navigation";
import { changeProductAction } from "../actions";

/** The catalogue's «Archiviati»: an archived product back in the catalogue, the product choice and the widget. */
export function RestoreProductButton({ id }: { id: string }) {
  const t = useTranslations("Products");
  const router = useRouter();
  const [pending, start] = useTransition();
  const [failed, setFailed] = useState(false);
  return (
    <>
      <Button
        variant="outline"
        size="sm"
        disabled={pending}
        onClick={() =>
          start(async () => {
            const r = await changeProductAction(id, "restore");
            if (!r.ok) return setFailed(true);
            router.refresh();
          })
        }
      >
        <Icon name="archive-restore" />
        {t("restore")}
      </Button>
      {failed ? <FieldError>{t("restoreFailed")}</FieldError> : null}
    </>
  );
}
