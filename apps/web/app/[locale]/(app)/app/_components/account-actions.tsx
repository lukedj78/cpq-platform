"use client";

import { authClient } from "@cpq-platform/auth/client";
import { Button } from "@cpq-platform/ui/components/button";
import { useTranslations } from "next-intl";
import { useState } from "react";

/** Creates a passkey from the home page. Signing out lives in the account menu, not here. */
export function AccountActions() {
  const t = useTranslations("App");
  const [done, setDone] = useState(false);
  return (
    <div className="flex flex-wrap items-center gap-3">
      <Button
        onClick={async () => {
          const result = await authClient.passkey.addPasskey();
          if (!result?.error) setDone(true);
        }}
      >
        {t("passkeyCreate")}
      </Button>
      <span role="status" className="text-sm text-valid">
        {done ? t("passkeyCreated") : ""}
      </span>
    </div>
  );
}
