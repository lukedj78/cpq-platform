"use client";

import { authClient } from "@cpq-platform/auth/client";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@cpq-platform/ui/components/alert-dialog";
import { useTranslations } from "next-intl";

/** Wireframe C26: asks before a person loses their access; open while there is a `member`. */
export function RemoveMember({
  member,
  onClose,
  onRemoved,
}: {
  member: { id: string; name: string } | null;
  onClose: () => void;
  onRemoved: () => void;
}) {
  const t = useTranslations("Members");
  return (
    <AlertDialog open={member !== null} onOpenChange={(open) => (open ? null : onClose())}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t("removeTitle", { name: member?.name ?? "" })}</AlertDialogTitle>
          <AlertDialogDescription>{t("removeDescription")}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{t("cancel")}</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            onClick={async () => {
              if (member) await authClient.organization.removeMember({ memberIdOrEmail: member.id });
              onClose();
              onRemoved();
            }}
          >
            {t("remove")}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
