"use client";

import { authClient } from "@cpq-platform/auth/client";
import type { Role } from "@cpq-platform/services";
import { Avatar, AvatarFallback } from "@cpq-platform/ui/components/avatar";
import { Button } from "@cpq-platform/ui/components/button";
import { Card, CardContent, CardHeader, CardTitle } from "@cpq-platform/ui/components/card";
import { DescriptionItem, DescriptionList } from "@cpq-platform/ui/components/description-list";
import { Field, FieldDescription, FieldError, FieldLabel } from "@cpq-platform/ui/components/field";
import { Icon } from "@cpq-platform/ui/components/icon";
import { Input } from "@cpq-platform/ui/components/input";
import { Item, ItemContent, ItemDescription, ItemTitle } from "@cpq-platform/ui/components/item";
import { NativeSelect, NativeSelectOption } from "@cpq-platform/ui/components/native-select";
import { PageHeader } from "@cpq-platform/ui/components/page-header";
import { useLocale, useTranslations } from "next-intl";
import { useTheme } from "next-themes";
import { useId, useState, useSyncExternalStore, useTransition } from "react";
import { usePathname, useRouter } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { addPasskey as createPasskey } from "@/lib/add-passkey";
import { ChangeEmail } from "./change-email";

type Note = "saved" | "emailChanged" | "passkeyAdded" | "sessionsClosed";
type Problem = "general" | "signInAgain" | "passkeyFailed";

const plausible = (address: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address.trim());
const never = () => () => {};

/** Wireframe C10: the name is saved on leaving its field, the language and the theme on choosing them. */
export function ProfileForm({
  name: savedName,
  email,
  initials,
  role,
  passkeys,
  sessions,
  support,
}: {
  name: string;
  email: string;
  initials: string;
  role: Role;
  passkeys: string[];
  sessions: { count: number; devices: string[] };
  /** An operator is inside this account (board P19): the person's name and ways in are not theirs to change. */
  support: boolean;
}) {
  const t = useTranslations("Profile");
  const nav = useTranslations("Nav");
  const roles = useTranslations("Roles");
  const id = useId();
  const router = useRouter();
  const pathname = usePathname();
  const locale = useLocale();
  const { theme, setTheme } = useTheme();
  // The theme lives in the browser: the server's page and the first render both show the default.
  const ready = useSyncExternalStore(
    never,
    () => true,
    () => false,
  );
  const [name, setName] = useState(savedName);
  const [note, setNote] = useState<Note | null>(null);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [pending, start] = useTransition();
  const [address, setAddress] = useState(email);
  const [changing, setChanging] = useState(false);
  const empty = name.trim() === "";

  const settle = (done: Note | null, failed: Problem | null) => {
    setNote(done);
    setProblem(failed);
    if (done) router.refresh();
  };

  const saveName = () => {
    const next = name.trim();
    if (!next || next === savedName) return;
    start(async () => {
      const r = await authClient.updateUser({ name: next });
      settle(r.error ? null : "saved", r.error ? "general" : null);
    });
  };

  const askCode = () =>
    start(async () => {
      const r = await authClient.emailOtp.sendVerificationOtp({ email, type: "email-verification" });
      setProblem(r.error ? "general" : null);
      setChanging(!r.error);
    });

  const addPasskey = () =>
    start(async () => {
      const result = await createPasskey();
      if (result === "added") return settle("passkeyAdded", null);
      if (result === "cancelled") return settle(null, null);
      settle(null, result === "signInAgain" ? "signInAgain" : "passkeyFailed");
    });

  const closeOthers = () =>
    start(async () => {
      const r = await authClient.revokeOtherSessions();
      settle(r.error ? null : "sessionsClosed", r.error ? "general" : null);
    });

  const language = (layout: "desk" | "phone") => (
    <Field>
      <FieldLabel htmlFor={`${id}-${layout}-language`}>{nav("language")}</FieldLabel>
      <NativeSelect
        id={`${id}-${layout}-language`}
        width="full"
        value={locale}
        onChange={(e) => router.replace(pathname, { locale: e.target.value })}
      >
        {routing.locales.map((l) => (
          <NativeSelectOption key={l} value={l} lang={l}>
            {nav(`locales.${l}`)}
          </NativeSelectOption>
        ))}
      </NativeSelect>
    </Field>
  );
  const appearance = (layout: "desk" | "phone") => (
    <Field>
      <FieldLabel htmlFor={`${id}-${layout}-theme`}>{nav("theme")}</FieldLabel>
      <NativeSelect
        id={`${id}-${layout}-theme`}
        width="full"
        value={(ready && theme) || "light"}
        onChange={(e) => setTheme(e.target.value)}
      >
        <NativeSelectOption value="system">{nav("themeSystem")}</NativeSelectOption>
        <NativeSelectOption value="light">{nav("themeLight")}</NativeSelectOption>
        <NativeSelectOption value="dark">{nav("themeDark")}</NativeSelectOption>
      </NativeSelect>
    </Field>
  );
  const person = (description: string) => (
    <Item variant="bare" size="default" flush>
      <Avatar size="person" tone="ink" aria-hidden="true">
        <AvatarFallback>{initials}</AvatarFallback>
      </Avatar>
      <ItemContent gap={2}>
        <ItemTitle>{savedName || email}</ItemTitle>
        <ItemDescription size="label">{description}</ItemDescription>
      </ItemContent>
    </Item>
  );

  return (
    <>
      {changing ? (
        <ChangeEmail
          email={email}
          next={address.trim().toLowerCase()}
          onClose={() => setChanging(false)}
          onDone={() => {
            setChanging(false);
            setAddress(address.trim().toLowerCase());
            settle("emailChanged", null);
          }}
        />
      ) : null}
      <div className="flex flex-col gap-6 max-md:hidden">
        <PageHeader title={t("title")} />
        {person(savedName ? `${email} · ${roles(role)}` : roles(role))}
        <div className="grid max-w-205 grid-cols-2 gap-4">
          <Field data-invalid={empty || undefined}>
            <FieldLabel htmlFor={`${id}-name`}>{t("name")}</FieldLabel>
            <Input
              id={`${id}-name`}
              value={name}
              maxLength={120}
              autoComplete="name"
              readOnly={support}
              aria-invalid={empty || undefined}
              onChange={(e) => {
                setName(e.target.value);
                setNote(null);
              }}
              onBlur={saveName}
              onKeyDown={(e) => {
                if (e.key === "Enter") e.currentTarget.blur();
              }}
            />
            {empty ? <FieldError match>{t("nameEmpty")}</FieldError> : null}
          </Field>
          <Field>
            <FieldLabel htmlFor={`${id}-email`}>{t("email")}</FieldLabel>
            <Input
              id={`${id}-email`}
              type="email"
              value={address}
              autoComplete="email"
              readOnly={support}
              onChange={(e) => {
                setAddress(e.target.value);
                setNote(null);
              }}
            />
            {address.trim().toLowerCase() === email ? null : (
              <div className="flex">
                <Button variant="outline" size="sm" disabled={pending || !plausible(address)} onClick={askCode}>
                  {t("changeEmail.title")}
                </Button>
              </div>
            )}
          </Field>
          {language("desk")}
          {appearance("desk")}
        </div>
        <Card size="board" className="max-w-215.5">
          <CardHeader>
            <CardTitle>{t("access")}</CardTitle>
          </CardHeader>
          <CardContent gap="board" className="flex flex-col">
            <DescriptionList>
              <DescriptionItem term={t("passkeys")} mono={false}>
                {passkeys.length > 0 ? passkeys.join(" · ") : t("noPasskey")}
              </DescriptionItem>
              <DescriptionItem term={t("emailCode")} mono={false}>
                {t("always")}
              </DescriptionItem>
              <DescriptionItem term={t("sessions")} mono={false}>
                {sessions.count > 0 ? `${sessions.count} · ${sessions.devices.join(", ")}` : "0"}
              </DescriptionItem>
            </DescriptionList>
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="outline" disabled={pending || support} onClick={addPasskey}>
                <Icon name="plus" />
                {t("addPasskey")}
              </Button>
              <Button variant="outline" disabled={pending || support} onClick={closeOthers}>
                <Icon name="log-out" />
                {t("closeOthers")}
              </Button>
            </div>
          </CardContent>
        </Card>
        {note ? (
          <FieldDescription role="status" size="hint">
            {t(note)}
          </FieldDescription>
        ) : null}
        {problem ? (
          <FieldDescription tone="destructive" role="alert">
            {t(`problem.${problem}`)}
          </FieldDescription>
        ) : null}
      </div>
      <div className="flex flex-col gap-3.5 md:hidden">
        {person(roles(role))}
        {language("phone")}
        {appearance("phone")}
        <DescriptionList>
          <DescriptionItem term={t("passkeys")} mono={false}>
            {t("devices", { n: passkeys.length })}
          </DescriptionItem>
        </DescriptionList>
        <Button
          variant="outline"
          size="bar"
          onClick={async () => {
            await authClient.signOut();
            router.replace("/sign-in");
          }}
        >
          <Icon name="log-out" />
          {nav("signOut")}
        </Button>
      </div>
    </>
  );
}
