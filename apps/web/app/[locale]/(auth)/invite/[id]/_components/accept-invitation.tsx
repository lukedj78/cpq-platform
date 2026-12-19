"use client";

import { authClient } from "@cpq-platform/auth/client";
import { Alert, AlertDescription } from "@cpq-platform/ui/components/alert";
import { Button } from "@cpq-platform/ui/components/button";
import { buttonVariants } from "@cpq-platform/ui/components/button-variants";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Link, useRouter } from "@/i18n/navigation";

export function AcceptInvitation({ id, signedIn }: { id: string; signedIn: boolean }) {
  const t = useTranslations("Invite");
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(false);

  if (!signedIn)
    return (
      <Link
        href={{ pathname: "/sign-in", query: { next: `/invite/${id}` } }}
        className={buttonVariants({ className: "w-full" })}
      >
        {t("signIn")}
      </Link>
    );

  return (
    <div className="flex flex-col gap-3">
      <Button
        disabled={pending}
        onClick={async () => {
          setPending(true);
          setError(false);
          const { data, error } = await authClient.organization.acceptInvitation({ invitationId: id });
          if (error || !data) {
            setPending(false);
            return setError(true);
          }
          await authClient.organization.setActive({ organizationId: data.invitation.organizationId });
          router.replace("/app");
          router.refresh();
        }}
      >
        {pending ? t("accepting") : t("accept")}
      </Button>
      <Button
        variant="ghost"
        disabled={pending}
        onClick={async () => {
          await authClient.organization.rejectInvitation({ invitationId: id });
          router.replace("/");
        }}
      >
        {t("reject")}
      </Button>
      {error ? (
        <Alert variant="destructive">
          <AlertDescription>{t("error")}</AlertDescription>
        </Alert>
      ) : null}
    </div>
  );
}
