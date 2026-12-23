"use client";

import { authClient } from "@cpq-platform/auth/client";
import { Button } from "@cpq-platform/ui/components/button";
import { Icon } from "@cpq-platform/ui/components/icon";
import { useRouter } from "@/i18n/navigation";

/** "Esci" on a service page (board Z10): ends the session and goes back to sign-in. */
export function SignOutButton({ label, className }: { label: string; className?: string }) {
  const router = useRouter();
  return (
    <Button
      variant="outline"
      className={className}
      onClick={async () => {
        await authClient.signOut();
        router.replace("/sign-in");
      }}
    >
      <Icon name="log-out" />
      {label}
    </Button>
  );
}
