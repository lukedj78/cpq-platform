"use client";

import { authClient } from "@cpq-platform/auth/client";
import { Alert, AlertTitle } from "@cpq-platform/ui/components/alert";
import { Avatar, AvatarFallback } from "@cpq-platform/ui/components/avatar";
import { Button } from "@cpq-platform/ui/components/button";
import { Card, CardContent } from "@cpq-platform/ui/components/card";
import { Field, FieldDescription, FieldLabel } from "@cpq-platform/ui/components/field";
import { Icon } from "@cpq-platform/ui/components/icon";
import { NativeSelect, NativeSelectOption } from "@cpq-platform/ui/components/native-select";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { useId, useState } from "react";
import { AuthHeading } from "@/components/auth/auth-heading";

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");

/**
 * Board B15: the organization the agent will see, what it may and may not do, then Approve or Cancel. Approving
 * makes the chosen organization the active one (the token carries it) and answers the agent's signed request.
 */
export function Consent({
  agent,
  organizations,
  initial,
  redirectUri,
  heading,
}: {
  agent: string;
  organizations: { id: string; name: string }[];
  initial: string;
  redirectUri: string | null;
  heading: ReactNode;
}) {
  const t = useTranslations("OAuthConsent");
  const id = useId();
  const [org, setOrg] = useState(initial);
  const [pending, setPending] = useState<"accept" | "deny" | null>(null);
  const [failed, setFailed] = useState(false);
  const current = organizations.find((o) => o.id === org);

  async function answer(accept: boolean) {
    setPending(accept ? "accept" : "deny");
    setFailed(false);
    if (accept) {
      const set = await authClient.organization.setActive({ organizationId: org });
      if (set.error) {
        setPending(null);
        return setFailed(true);
      }
    }
    const { data, error } = await authClient.oauth2.consent({ accept });
    if (error || !data?.url) {
      setPending(null);
      return setFailed(true);
    }
    window.location.assign(data.url);
  }

  return (
    <>
      <div className="flex items-center gap-2.5" aria-hidden>
        <Avatar size="lg" tone="accent">
          <AvatarFallback>{initials(agent)}</AvatarFallback>
        </Avatar>
        <Icon name="chevron-right" tone="muted" />
        <Avatar size="lg" tone="ink">
          <AvatarFallback>{initials(current?.name ?? "")}</AvatarFallback>
        </Avatar>
      </div>
      {heading}
      <Field>
        <FieldLabel htmlFor={id}>{t("organization")}</FieldLabel>
        <NativeSelect id={id} width="full" value={org} onChange={(e) => setOrg(e.target.value)}>
          {organizations.map((o) => (
            <NativeSelectOption key={o.id} value={o.id}>
              {o.name}
            </NativeSelectOption>
          ))}
        </NativeSelect>
        <FieldDescription size="hint">{t("organizationHint")}</FieldDescription>
      </Field>
      <Card size="xs">
        <CardContent className="flex flex-col" gap="snug">
          <p className="text-label font-medium">{t("can")}</p>
          {(["read", "configure", "save"] as const).map((k) => (
            <p key={k} className="flex items-start gap-2.5">
              <Icon name="check" tone="success" />
              {t(`allow.${k}`)}
            </p>
          ))}
          {(["publish", "send"] as const).map((k) => (
            <p key={k} className="flex items-start gap-2.5 text-muted-foreground">
              <Icon name="x" />
              {t(`deny.${k}`)}
            </p>
          ))}
        </CardContent>
      </Card>
      {failed ? (
        <Alert variant="destructive">
          <AlertTitle>{t("failed")}</AlertTitle>
        </Alert>
      ) : null}
      <div className="flex gap-2.5">
        <Button
          size="lg"
          variant="outline"
          className="flex-1"
          disabled={pending !== null}
          onClick={() => answer(false)}
        >
          {t("cancel")}
        </Button>
        <Button size="lg" className="flex-1" disabled={pending !== null || !org} onClick={() => answer(true)}>
          {t("approve")}
        </Button>
      </div>
      <p className="text-caption text-muted-foreground">
        {redirectUri ? (
          <>
            {t("returnsTo")} <span className="font-mono">{redirectUri}</span>.{" "}
          </>
        ) : null}
        {t("lasts")}
      </p>
    </>
  );
}

/** B15 Er: the agent's request is not valid any more. */
export function Invalid({ href }: { href: string }) {
  const t = useTranslations("OAuthConsent");
  return (
    <>
      <Avatar size="lg" tone="danger" shape="square">
        <AvatarFallback>
          <Icon name="circle-alert" />
        </AvatarFallback>
      </Avatar>
      <AuthHeading title={t("invalidTitle")} description={t("invalidText")} />
      <Button render={<a href={href} />}>{t("back")}</Button>
    </>
  );
}
