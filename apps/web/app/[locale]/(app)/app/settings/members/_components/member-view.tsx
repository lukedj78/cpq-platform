"use client";

import { authClient } from "@cpq-platform/auth/client";
import type { Role } from "@cpq-platform/services";
import { Avatar, AvatarFallback } from "@cpq-platform/ui/components/avatar";
import { Button } from "@cpq-platform/ui/components/button";
import { Card, CardContent, CardHeader, CardTitle } from "@cpq-platform/ui/components/card";
import { DescriptionItem, DescriptionList } from "@cpq-platform/ui/components/description-list";
import { Field, FieldDescription, FieldLabel } from "@cpq-platform/ui/components/field";
import { Icon } from "@cpq-platform/ui/components/icon";
import { Item, ItemActions, ItemContent, ItemDescription, ItemTitle } from "@cpq-platform/ui/components/item";
import { NativeSelect, NativeSelectOption } from "@cpq-platform/ui/components/native-select";
import { PageHeader } from "@cpq-platform/ui/components/page-header";
import { useTranslations } from "next-intl";
import { useId, useState, useTransition } from "react";
import { useRouter } from "@/i18n/navigation";
import { closeSessionsAction } from "../actions";
import { RemoveMember } from "./remove-member";
import { type Successor, TransferOwnership } from "./transfer-ownership";

/** Wireframe C25. */
export function MemberView({
  member,
  activity,
  isOwner,
  organization,
  successors,
}: {
  member: {
    id: string;
    name: string;
    initials: string;
    email: string;
    role: Role;
    since: string;
    passkeys: number;
    lastActive: string;
    editable: boolean;
  };
  activity: { id: string; text: string; when: string }[];
  /** Whoever is looking owns the organization: only an owner makes another one, or hands it over. */
  isOwner: boolean;
  organization: string;
  successors: Successor[];
}) {
  const t = useTranslations("Members");
  const id = useId();
  const router = useRouter();
  const [open, setOpen] = useState<"remove" | "transfer" | null>(null);
  const [note, setNote] = useState<"sessionsClosed" | "failed" | null>(null);
  const [pending, start] = useTransition();
  const roles: Role[] = member.editable
    ? isOwner
      ? ["owner", "admin", "modeler", "sales"]
      : ["admin", "modeler", "sales"]
    : [member.role];
  const canTransfer = isOwner && successors.length > 0;

  const setRole = (role: Role) =>
    start(async () => {
      const r = await authClient.organization.updateMemberRole({ memberId: member.id, role });
      setNote(r.error ? "failed" : null);
      router.refresh();
    });
  const closeSessions = () =>
    start(async () => {
      const r = await closeSessionsAction(member.id);
      setNote(r.ok ? "sessionsClosed" : "failed");
    });

  const roleField = (layout: "desk" | "phone") => (
    <Field>
      <FieldLabel htmlFor={`${id}-${layout}-role`}>{t("role")}</FieldLabel>
      <NativeSelect
        id={`${id}-${layout}-role`}
        width="full"
        value={member.role}
        disabled={!member.editable || pending}
        onChange={(e) => setRole(e.target.value as Role)}
      >
        {roles.map((r) => (
          <NativeSelectOption key={r} value={r}>
            {t(`roles.${r}`)}
          </NativeSelectOption>
        ))}
      </NativeSelect>
      <FieldDescription size="hint" className="max-md:hidden">
        {t(`roleHelp.${member.role}`)}
      </FieldDescription>
    </Field>
  );
  const facts = (
    <>
      <DescriptionItem term={t("passkeys")} mono={false}>
        {t("devices", { n: member.passkeys })}
      </DescriptionItem>
      <DescriptionItem term={t("lastActive")} mono={false}>
        {member.lastActive}
      </DescriptionItem>
    </>
  );
  const said = note ? (
    <FieldDescription size="hint" role={note === "failed" ? "alert" : "status"}>
      {t(note)}
    </FieldDescription>
  ) : null;

  return (
    <>
      <div className="flex flex-col gap-6 max-md:hidden">
        <PageHeader eyebrow={t("member")} title={member.name} />
        <Item variant="bare" size="default" flush>
          <Avatar size="person" tone="person" aria-hidden="true">
            <AvatarFallback>{member.initials}</AvatarFallback>
          </Avatar>
          <ItemContent gap={0}>
            <ItemTitle size="xl">{member.name}</ItemTitle>
            <ItemDescription>{t("memberSince", { email: member.email, date: member.since })}</ItemDescription>
          </ItemContent>
          <ItemActions gap={16}>
            {canTransfer ? (
              <Button variant="outline" onClick={() => setOpen("transfer")}>
                <Icon name="user-switch" />
                {t("transfer.title")}
              </Button>
            ) : null}
            {member.editable ? (
              <Button variant="destructive-outline" onClick={() => setOpen("remove")}>
                <Icon name="trash" />
                {t("remove")}
              </Button>
            ) : null}
          </ItemActions>
        </Item>
        <div className="grid min-h-53.5 grid-cols-2 gap-5">
          <Card size="board">
            <CardHeader>
              <CardTitle>{t("role")}</CardTitle>
            </CardHeader>
            <CardContent>{roleField("desk")}</CardContent>
          </Card>
          <Card size="board">
            <CardHeader>
              <CardTitle>{t("access")}</CardTitle>
            </CardHeader>
            <CardContent gap="board" className="flex flex-col">
              <DescriptionList>{facts}</DescriptionList>
              {member.editable ? (
                <Button variant="outline" disabled={pending} onClick={closeSessions}>
                  <Icon name="log-out" />
                  {t("closeSessions")}
                </Button>
              ) : null}
              {said}
            </CardContent>
          </Card>
        </div>
        <Card size="board">
          <CardHeader>
            <CardTitle>{t("recent")}</CardTitle>
          </CardHeader>
          <CardContent>
            {activity.length > 0 ? (
              <DescriptionList>
                {activity.map((a) => (
                  <DescriptionItem key={a.id} term={a.text} mono={false}>
                    {a.when}
                  </DescriptionItem>
                ))}
              </DescriptionList>
            ) : (
              <p className="m-0 text-label text-muted-foreground">{t("noActivity")}</p>
            )}
          </CardContent>
        </Card>
      </div>
      <div className="flex flex-1 flex-col gap-3.5 md:hidden">
        {roleField("phone")}
        <DescriptionList>{facts}</DescriptionList>
        {said}
        {member.editable || canTransfer ? (
          <div className="sticky bottom-0 -mx-4 mt-auto -mb-4 flex gap-2 border-t border-border bg-background px-4 pt-3 pb-7">
            {member.editable ? (
              <Button variant="destructive-outline" size="bar" onClick={() => setOpen("remove")}>
                {t("remove")}
              </Button>
            ) : null}
            {canTransfer ? (
              <Button variant="outline" size="bar" onClick={() => setOpen("transfer")}>
                {t("transfer.submit")}
              </Button>
            ) : null}
          </div>
        ) : null}
      </div>
      <RemoveMember
        member={open === "remove" ? member : null}
        onClose={() => setOpen(null)}
        onRemoved={() => router.replace("/app/settings/members")}
      />
      {open === "transfer" ? (
        <TransferOwnership
          successors={successors}
          chosen={member.id}
          organization={organization}
          onClose={() => setOpen(null)}
        />
      ) : null}
    </>
  );
}
