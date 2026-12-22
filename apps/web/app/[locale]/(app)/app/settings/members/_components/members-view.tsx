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
import { Avatar, AvatarFallback } from "@cpq-platform/ui/components/avatar";
import { Badge } from "@cpq-platform/ui/components/badge";
import { Button } from "@cpq-platform/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@cpq-platform/ui/components/dropdown-menu";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@cpq-platform/ui/components/field";
import { Icon } from "@cpq-platform/ui/components/icon";
import { Input } from "@cpq-platform/ui/components/input";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from "@cpq-platform/ui/components/item";
import { PageHeader } from "@cpq-platform/ui/components/page-header";
import { ResponsiveDialog } from "@cpq-platform/ui/components/responsive-dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@cpq-platform/ui/components/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@cpq-platform/ui/components/table";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { useRouter } from "@/i18n/navigation";
import { submitting } from "@/lib/form";

const invitable = ["admin", "modeler", "sales"] as const;
type Invitable = (typeof invitable)[number];
const assignable = ["owner", ...invitable] as const;
type Assignable = (typeof assignable)[number];

interface MemberRow {
  id: string;
  userId: string;
  name: string;
  initials: string;
  email: string;
  role: string;
  lastActive: string;
}
interface InvitationRow {
  id: string;
  email: string;
  role: string;
  expires: string;
}

/** Board C2: the people with their role, state and last access, then the invitations still open. */
export function MembersView({
  members,
  invitations,
  currentUserId,
  canManage,
  canAudit,
  isOwner,
}: {
  members: MemberRow[];
  invitations: InvitationRow[];
  currentUserId: string;
  canManage: boolean;
  /** Can open the audit log, to see what a person did. */
  canAudit: boolean;
  isOwner: boolean;
}) {
  const t = useTranslations("Members");
  const router = useRouter();
  const [inviting, setInviting] = useState(false);
  const [removing, setRemoving] = useState<MemberRow | null>(null);
  const [opened, setOpened] = useState<MemberRow | null>(null);
  const roleLabel = (r: string) => (assignable.includes(r as Assignable) ? t(`roles.${r as Assignable}`) : r);
  // An owner's role is changed by an owner only; nobody changes their own.
  const editable = (m: MemberRow) => canManage && m.userId !== currentUserId && (m.role !== "owner" || isOwner);
  const choices = isOwner ? assignable : invitable;
  const setRole = async (m: MemberRow, role: string) => {
    await authClient.organization.updateMemberRole({ memberId: m.id, role: role as Assignable });
    router.refresh();
  };

  // The kit's select, so the role opens as a menu like the others rather than the system's list (C2).
  const roleSelect = (m: MemberRow, id?: string) => {
    const options = (editable(m) ? choices : [m.role]).map((r) => ({ value: r, label: roleLabel(r) }));
    return (
      <Select
        items={options}
        defaultValue={m.role}
        disabled={!editable(m)}
        onValueChange={(value) => value && setRole(m, value)}
      >
        <SelectTrigger id={id} aria-label={id ? undefined : t("roleOf", { name: m.name })} size="sm" className="w-40">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    );
  };

  return (
    <div className="flex flex-col gap-5 max-md:gap-3.5">
      <PageHeader
        className="max-md:hidden"
        as="h2"
        size="section"
        title={t("title")}
        description={t("description")}
        actions={
          canManage ? (
            <Button onClick={() => setInviting(true)}>
              <Icon name="user-plus" />
              {t("invite")}
            </Button>
          ) : null
        }
      />

      <div className="max-md:hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("person")}</TableHead>
              <TableHead>{t("role")}</TableHead>
              <TableHead>{t("status")}</TableHead>
              <TableHead>{t("lastActive")}</TableHead>
              <TableHead>
                <span className="sr-only">{t("actions")}</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {members.map((m) => (
              <TableRow key={m.id}>
                <TableCell>
                  <span className="flex items-center gap-2.5">
                    <Avatar size="brand" tone="person" aria-hidden="true">
                      <AvatarFallback>{m.initials}</AvatarFallback>
                    </Avatar>
                    <span className="grid">
                      <span className="font-label leading-4.5">
                        {m.name}
                        {m.userId === currentUserId ? <span className="sr-only"> ({t("you")})</span> : null}
                      </span>
                      <span className="text-caption leading-4 text-muted-foreground">{m.email}</span>
                    </span>
                  </span>
                </TableCell>
                <TableCell>{roleSelect(m)}</TableCell>
                <TableCell>
                  <Badge variant="success">{t("active")}</Badge>
                </TableCell>
                <TableCell>{m.lastActive}</TableCell>
                <TableCell>
                  {/* Every row has its menu, as on the board: what the person did, their email, and removing them. */}
                  <DropdownMenu>
                    <DropdownMenuTrigger
                      render={<Button variant="ghost" size="icon" aria-label={t("moreActions", { name: m.name })} />}
                    >
                      <Icon name="more-horizontal" />
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      {canAudit ? (
                        <DropdownMenuItem onClick={() => router.push(`/app/settings/audit?who=${m.userId}`)}>
                          <Icon name="list" />
                          {t(m.userId === currentUserId ? "activityOwn" : "activity")}
                        </DropdownMenuItem>
                      ) : null}
                      <DropdownMenuItem onClick={() => navigator.clipboard?.writeText(m.email)}>
                        <Icon name="copy" />
                        {t("copyEmail")}
                      </DropdownMenuItem>
                      {editable(m) ? (
                        <>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem destructive onClick={() => setRemoving(m)}>
                            <Icon name="user-x" />
                            {t("remove")}
                          </DropdownMenuItem>
                        </>
                      ) : null}
                    </DropdownMenuContent>
                  </DropdownMenu>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <ul className="flex flex-col gap-3.5 md:hidden">
        {members.map((m) => (
          <li key={m.id}>
            <Item
              variant="card"
              size="person"
              className="w-full"
              render={<button type="button" onClick={() => setOpened(m)} />}
            >
              <ItemMedia>
                <Avatar size="brand" tone="person" aria-hidden="true">
                  <AvatarFallback>{m.initials}</AvatarFallback>
                </Avatar>
              </ItemMedia>
              <ItemContent gap={0}>
                <ItemTitle>{m.name}</ItemTitle>
                <ItemDescription size="detail">{roleLabel(m.role)}</ItemDescription>
              </ItemContent>
              <ItemActions>
                <Icon name="chevron-right" />
              </ItemActions>
            </Item>
          </li>
        ))}
      </ul>
      {canManage ? (
        <Button size="bar" className="md:hidden" onClick={() => setInviting(true)}>
          <Icon name="user-plus" />
          {t("invite")}
        </Button>
      ) : null}

      {invitations.length > 0 ? (
        <section className="flex flex-col gap-5 max-md:hidden" aria-labelledby="pending-invitations">
          <h3 id="pending-invitations" className="text-body-lg font-label">
            {t("pendingCount", { count: invitations.length })}
          </h3>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("invitation")}</TableHead>
                <TableHead>{t("role")}</TableHead>
                <TableHead>{t("expires")}</TableHead>
                <TableHead>
                  <span className="sr-only">{t("actions")}</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {invitations.map((i) => (
                <TableRow key={i.id}>
                  <TableCell mono>{i.email}</TableCell>
                  <TableCell>{roleLabel(i.role)}</TableCell>
                  <TableCell>{i.expires}</TableCell>
                  <TableCell>
                    {canManage ? (
                      <span className="flex gap-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={async () => {
                            await authClient.organization.inviteMember({
                              email: i.email,
                              role: i.role as Invitable,
                              resend: true,
                            });
                            router.refresh();
                          }}
                        >
                          {t("resend")}
                        </Button>
                        <Button
                          variant="destructive-ghost"
                          size="sm"
                          onClick={async () => {
                            await authClient.organization.cancelInvitation({ invitationId: i.id });
                            router.refresh();
                          }}
                        >
                          {t("revoke")}
                        </Button>
                      </span>
                    ) : null}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </section>
      ) : null}

      <InviteDialog
        open={inviting}
        onOpenChange={setInviting}
        onInvited={() => {
          setInviting(false);
          router.refresh();
        }}
      />

      <ResponsiveDialog
        open={opened !== null}
        onOpenChange={(open) => (open ? null : setOpened(null))}
        title={opened?.name ?? ""}
        description={opened?.email ?? ""}
      >
        {opened ? (
          <FieldGroup className="mb-4">
            <Field>
              <FieldLabel htmlFor="member-role">{t("role")}</FieldLabel>
              {roleSelect(opened, "member-role")}
            </Field>
            <FieldDescription>{t("lastActiveLine", { when: opened.lastActive })}</FieldDescription>
            {editable(opened) ? (
              <Button
                variant="destructive-outline"
                onClick={() => {
                  setRemoving(opened);
                  setOpened(null);
                }}
              >
                {t("remove")}
              </Button>
            ) : null}
          </FieldGroup>
        ) : null}
      </ResponsiveDialog>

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
      footer={
        <>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            {t("cancel")}
          </Button>
          <Button type="submit" form="invite-form" disabled={pending}>
            <Icon name="send" />
            {pending ? t("sending") : t("send")}
          </Button>
        </>
      }
    >
      <form id="invite-form" onSubmit={submitting(invite)}>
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
            <Select
              items={invitable.map((r) => ({ value: r, label: t(`roles.${r}`) }))}
              value={role}
              onValueChange={(value) => value && setRole(value)}
            >
              <SelectTrigger id="invite-role" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {invitable.map((r) => (
                  <SelectItem key={r} value={r}>
                    {t(`roles.${r}`)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <FieldDescription size="hint">{t(`roleHelp.${role}`)}</FieldDescription>
          </Field>
        </FieldGroup>
      </form>
    </ResponsiveDialog>
  );
}
