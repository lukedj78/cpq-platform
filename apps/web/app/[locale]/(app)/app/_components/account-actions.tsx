"use client";

import { authClient } from "@cpq-platform/auth/client";
import { Button } from "@cpq-platform/ui/components/button";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { useRouter } from "@/i18n/navigation";

export function AccountActions() {
  const t = useTranslations("App");
  const router = useRouter();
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
      <Button
        variant="ghost"
        onClick={async () => {
          await authClient.signOut();
          router.replace("/sign-in");
        }}
      >
        {t("signOut")}
      </Button>
      <span role="status" className="text-sm text-valid">
        {done ? t("passkeyCreated") : ""}
      </span>
    </div>
  );
}
