"use client";

import { Button } from "@cpq-platform/ui/components/button";
import { Field, FieldContent, FieldDescription, FieldError, FieldLabel } from "@cpq-platform/ui/components/field";
import { Icon } from "@cpq-platform/ui/components/icon";
import { Input } from "@cpq-platform/ui/components/input";
import { NativeSelect, NativeSelectOption } from "@cpq-platform/ui/components/native-select";
import { ResponsiveDialog } from "@cpq-platform/ui/components/responsive-dialog";
import { Switch } from "@cpq-platform/ui/components/switch";
import { useIsMobile } from "@cpq-platform/ui/hooks/use-mobile";
import { useTranslations } from "next-intl";
import { useId, useState, useTransition } from "react";
import { useRouter } from "@/i18n/navigation";
import { type TransferResult, transferOwnershipAction } from "../actions";

export type Successor = { id: string; name: string; email: string };

/** Wireframe C27: who owns the organization from now on, and whether who hands it over stays. */
export function TransferOwnership({
  successors,
  chosen,
  organization,
  onClose,
}: {
  successors: Successor[];
  /** The person whose page this opened from. */
  chosen: string;
  organization: string;
  onClose: () => void;
}) {
  const t = useTranslations("Members.transfer");
  const members = useTranslations("Members");
  const id = useId();
  const phone = useIsMobile();
  const router = useRouter();
  const [memberId, setMemberId] = useState(
    successors.some((s) => s.id === chosen) ? chosen : (successors[0]?.id ?? ""),
  );
  const [stay, setStay] = useState(true);
  const [confirm, setConfirm] = useState("");
  const [problem, setProblem] = useState<Extract<TransferResult, { ok: false }>["field"] | null>(null);
  const [pending, start] = useTransition();

  const transfer = () =>
    start(async () => {
      const r = await transferOwnershipAction({ memberId, stay, confirm });
      if (!r.ok) return setProblem(r.field);
      onClose();
      // Who stays is an admin now; who left lands in their other organization, or where a new one is made.
      if (stay) router.refresh();
      else router.replace("/app");
    });

  return (
    <ResponsiveDialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      media={<Icon name="user-switch" />}
      title={t("title")}
      closeLabel={members("cancel")}
      size="form-narrow"
      footer={
        <>
          <Button variant="outline" className="max-md:hidden" onClick={onClose}>
            {members("cancel")}
          </Button>
          <Button type="submit" size={phone ? "bar" : undefined} form={`${id}-form`} disabled={pending || !memberId}>
            {t("submit")}
          </Button>
        </>
      }
    >
      <form id={`${id}-form`} className="flex flex-col gap-3.5" action={transfer}>
        <Field>
          <FieldLabel htmlFor={`${id}-member`}>{t("newOwner")}</FieldLabel>
          <NativeSelect id={`${id}-member`} width="full" value={memberId} onChange={(e) => setMemberId(e.target.value)}>
            {successors.map((s) => (
              <NativeSelectOption key={s.id} value={s.id}>
                {s.name === s.email ? s.email : `${s.name} · ${s.email}`}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </Field>
        <Field orientation="horizontal" variant="item" className="-my-1">
          <FieldContent>
            <FieldLabel size="body" htmlFor={`${id}-stay`}>
              {t("stay")}
            </FieldLabel>
            {stay ? null : <FieldDescription size="hint">{t("leaving")}</FieldDescription>}
          </FieldContent>
          <Switch id={`${id}-stay`} checked={stay} onCheckedChange={setStay} />
        </Field>
        <Field data-invalid={problem === "confirm" || undefined}>
          <FieldLabel htmlFor={`${id}-confirm`}>{t("confirm")}</FieldLabel>
          <Input
            id={`${id}-confirm`}
            required
            autoComplete="off"
            value={confirm}
            aria-invalid={problem === "confirm" || undefined}
            onChange={(e) => {
              setConfirm(e.target.value);
              setProblem(null);
            }}
          />
          {problem === "confirm" ? <FieldError match>{t("wrongName", { name: organization })}</FieldError> : null}
        </Field>
        {problem === "general" ? (
          <FieldDescription tone="destructive" role="alert">
            {members("failed")}
          </FieldDescription>
        ) : null}
      </form>
    </ResponsiveDialog>
  );
}
