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
import { Badge } from "@cpq-platform/ui/components/badge";
import { Button } from "@cpq-platform/ui/components/button";
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@cpq-platform/ui/components/card";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@cpq-platform/ui/components/field";
import { Input } from "@cpq-platform/ui/components/input";
import { NativeSelect, NativeSelectOption } from "@cpq-platform/ui/components/native-select";
import { ResponsiveDialog } from "@cpq-platform/ui/components/responsive-dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@cpq-platform/ui/components/table";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { useRouter } from "@/i18n/navigation";

const invitable = ["admin", "modeler", "sales"] as const;
type Invitable = (typeof invitable)[number];

interface MemberRow {
  id: string;
  userId: string;
  name: string;
  email: string;
  role: string;
}
interface InvitationRow {
  id: string;
  email: string;
  role: string;
  expires: string;
}

export function MembersView({
  members,
  invitations,
  currentUserId,
  canManage,
}: {
  members: MemberRow[];
  invitations: InvitationRow[];
  currentUserId: string;
  canManage: boolean;
}) {
  const t = useTranslations("Members");
  const roles = useTranslations("Roles");
  const router = useRouter();
  const [inviting, setInviting] = useState(false);
  const [removing, setRemoving] = useState<MemberRow | null>(null);
  const roleLabel = (r: string) => (["owner", "admin", "modeler", "sales"].includes(r) ? roles(r as Invitable) : r);

  return (
    <div className="flex flex-col gap-6">
      <Card>
        <CardHeader>
          <CardTitle>{t("people")}</CardTitle>
          {canManage ? (
            <CardAction>
              <Button onClick={() => setInviting(true)}>{t("invite")}</Button>
            </CardAction>
          ) : null}
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("name")}</TableHead>
                <TableHead>{t("role")}</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {members.map((m) => {
                const self = m.userId === currentUserId;
                const editable = canManage && !self && m.role !== "owner";
                return (
                  <TableRow key={m.id}>
                    <TableCell>
                      <div className="flex flex-col">
                        <span className="font-medium">
                          {m.name} {self ? <span className="text-muted-foreground">({t("you")})</span> : null}
                        </span>
                        {m.name !== m.email ? <span className="text-sm text-muted-foreground">{m.email}</span> : null}
                      </div>
                    </TableCell>
                    <TableCell>
                      {editable ? (
                        <NativeSelect
                          aria-label={t("changeRole")}
                          size="sm"
                          defaultValue={m.role}
                          onChange={async (e) => {
                            await authClient.organization.updateMemberRole({
                              memberId: m.id,
                              role: e.target.value as Invitable,
                            });
                            router.refresh();
                          }}
                        >
                          {invitable.map((r) => (
                            <NativeSelectOption key={r} value={r}>
                              {roles(r)}
                            </NativeSelectOption>
                          ))}
                        </NativeSelect>
                      ) : (
                        <Badge variant="secondary">{roleLabel(m.role)}</Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      {editable ? (
                        <Button variant="ghost" size="sm" onClick={() => setRemoving(m)}>
                          {t("remove")}
                        </Button>
                      ) : null}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t("pending")}</CardTitle>
        </CardHeader>
        <CardContent>
          {invitations.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t("noPending")}</p>
          ) : (
            <Table>
              <TableBody>
                {invitations.map((i) => (
                  <TableRow key={i.id}>
                    <TableCell>{i.email}</TableCell>
                    <TableCell>
                      <Badge variant="outline">{roleLabel(i.role)}</Badge>
                    </TableCell>
                    <TableCell>
                      <span className="text-sm text-muted-foreground">{t("expires", { date: i.expires })}</span>
                    </TableCell>
                    <TableCell className="text-right">
                      {canManage ? (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={async () => {
                            await authClient.organization.cancelInvitation({ invitationId: i.id });
                            router.refresh();
                          }}
                        >
                          {t("cancelInvite")}
                        </Button>
                      ) : null}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <InviteDialog
        open={inviting}
        onOpenChange={setInviting}
        onInvited={() => {
          setInviting(false);
          router.refresh();
        }}
      />

      <AlertDialog open={removing !== null} onOpenChange={(open) => (open ? null : setRemoving(null))}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("removeTitle", { name: removing?.name ?? "" })}</AlertDialogTitle>
            <AlertDialogDescription>{t("removeDescription")}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("cancel")}</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={async () => {
                if (removing) await authClient.organization.removeMember({ memberIdOrEmail: removing.id });
                setRemoving(null);
                router.refresh();
              }}
            >
              {t("remove")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function InviteDialog({
  open,
  onOpenChange,
  onInvited,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onInvited: () => void;
}) {
  const t = useTranslations("Members");
  const roles = useTranslations("Roles");
  const [role, setRole] = useState<Invitable>("modeler");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(false);

  async function invite(formData: FormData) {
    const email = String(formData.get("email") ?? "").trim();
    setPending(true);
    setError(false);
    const { error } = await authClient.organization.inviteMember({ email, role });
    setPending(false);
    if (error) return setError(true);
    onInvited();
  }

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={onOpenChange}
      title={t("inviteTitle")}
      description={t("inviteDescription")}
    >
      <form action={invite} className="pb-4">
        <FieldGroup>
          <Field data-invalid={error ? true : undefined}>
            <FieldLabel htmlFor="invite-email">{t("email")}</FieldLabel>
            <Input
              id="invite-email"
              name="email"
              type="email"
              required
              autoComplete="off"
              aria-invalid={error || undefined}
            />
            {error ? <FieldError>{t("inviteError")}</FieldError> : null}
          </Field>
          <Field>
            <FieldLabel htmlFor="invite-role">{t("role")}</FieldLabel>
            <NativeSelect id="invite-role" value={role} onChange={(e) => setRole(e.target.value as Invitable)}>
              {invitable.map((r) => (
                <NativeSelectOption key={r} value={r}>
                  {roles(r)}
                </NativeSelectOption>
              ))}
            </NativeSelect>
            <FieldDescription>{t(`roleHelp.${role}`)}</FieldDescription>
          </Field>
          <Button type="submit" disabled={pending}>
            {pending ? t("sending") : t("send")}
          </Button>
        </FieldGroup>
      </form>
    </ResponsiveDialog>
  );
}
