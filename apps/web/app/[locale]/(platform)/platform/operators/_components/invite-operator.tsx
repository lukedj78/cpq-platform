"use client";

import type { PlatformRole } from "@cpq-platform/auth/permissions";
import { Button } from "@cpq-platform/ui/components/button";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@cpq-platform/ui/components/field";
import { Icon } from "@cpq-platform/ui/components/icon";
import { Input } from "@cpq-platform/ui/components/input";
import { ResponsiveDialog } from "@cpq-platform/ui/components/responsive-dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@cpq-platform/ui/components/select";
import { useTranslations } from "next-intl";
import { type FormEvent, useState, useTransition } from "react";
import { inviteOperatorAction } from "../actions";

const roles = ["support", "platform-viewer", "platform-admin", "platform-owner"] as const satisfies PlatformRole[];

/** Board P10 «Invita operatore»: an address and a role. The console sends no email: it says where they sign in. */
export function InviteOperator() {
  const t = useTranslations("PlatformOperators");
  const names = useTranslations("PlatformRoles");
  const [open, setOpen] = useState(false);
  const [role, setRole] = useState<(typeof roles)[number]>("support");
  const [error, setError] = useState<"invalid" | "conflict" | "failed" | null>(null);
  const [invited, setInvited] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const show = (next: boolean) => {
    setOpen(next);
    if (next) {
      setError(null);
      setInvited(null);
      setRole("support");
    }
  };
  const invite = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const email = String(new FormData(e.currentTarget).get("email") ?? "").trim();
    setError(null);
    start(async () => {
      const r = await inviteOperatorAction(email, role);
      if (r.ok) setInvited(email);
      else setError(r.code === "invalid" || r.code === "conflict" ? r.code : "failed");
    });
  };
  return (
    <>
      <Button onClick={() => show(true)}>
        <Icon name="user-plus" />
        {t("invite")}
      </Button>
      <ResponsiveDialog
        open={open}
        onOpenChange={show}
        title={t("invite")}
        description={invited ? t("invited", { email: invited }) : t("inviteDescription")}
        footer={
          invited ? (
            <Button onClick={() => show(false)}>{t("done")}</Button>
          ) : (
            <>
              <Button variant="outline" onClick={() => show(false)}>
                {t("cancel")}
              </Button>
              <Button type="submit" form="invite-operator" disabled={pending}>
                {t("confirm")}
              </Button>
            </>
          )
        }
      >
        {invited ? null : (
          <form id="invite-operator" onSubmit={invite}>
            <FieldGroup>
              <Field data-invalid={error ? true : undefined}>
                <FieldLabel htmlFor="operator-email">{t("email")}</FieldLabel>
                <Input
                  id="operator-email"
                  name="email"
                  type="email"
                  required
                  autoComplete="off"
                  aria-invalid={error ? true : undefined}
                />
                {error ? <FieldError>{t(`errors.${error}`)}</FieldError> : null}
              </Field>
              <Field>
                <FieldLabel htmlFor="operator-role">{t("columns.role")}</FieldLabel>
                <Select
                  items={roles.map((r) => ({ value: r, label: names(r) }))}
                  value={role}
                  onValueChange={(value) => value && setRole(value)}
                >
                  <SelectTrigger id="operator-role" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {roles.map((r) => (
                      <SelectItem key={r} value={r}>
                        {names(r)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FieldDescription size="hint">{t(`roleHelp.${role}`)}</FieldDescription>
              </Field>
            </FieldGroup>
          </form>
        )}
      </ResponsiveDialog>
    </>
  );
}
