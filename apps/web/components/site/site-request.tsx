"use client";

import { Alert, AlertDescription, AlertTitle } from "@cpq-platform/ui/components/alert";
import { Button } from "@cpq-platform/ui/components/button";
import { Card } from "@cpq-platform/ui/components/card";
import { Checkbox } from "@cpq-platform/ui/components/checkbox";
import { Field, FieldError, FieldGroup, FieldLabel } from "@cpq-platform/ui/components/field";
import { Icon } from "@cpq-platform/ui/components/icon";
import { Input } from "@cpq-platform/ui/components/input";
import { NativeSelect, NativeSelectOption } from "@cpq-platform/ui/components/native-select";
import { SiteHeading, SiteLead, SiteSection } from "@cpq-platform/ui/components/site-section";
import { Textarea } from "@cpq-platform/ui/components/textarea";
import { useTranslations } from "next-intl";
import { type ReactNode, useEffect, useRef, useState, useTransition } from "react";
import { Link } from "@/i18n/navigation";
import { submitting } from "@/lib/form";
import { type SiteRequestField, type SiteRequestKind, sectors, sizes, type Topic, topics } from "@/lib/site/request";
import { type SiteRequestResult, sendSiteRequestAction } from "@/lib/site/send-request";
import { SiteButton } from "./site-button";

type Failure = Exclude<SiteRequestResult, { ok: true }>;

/** Boards A2 and A10: the page's words (`children`) beside the form; once sent, the thanks take the whole page. */
export function SiteRequest({
  kind,
  topic,
  children,
}: {
  kind: SiteRequestKind;
  topic?: Topic | undefined;
  children: ReactNode;
}) {
  const [sent, setSent] = useState(false);
  if (sent) return <Sent kind={kind} />;
  return (
    <SiteSection>
      <div className="grid items-start gap-6 lg:grid-cols-[1fr_520px] lg:gap-16">
        {children}
        <RequestForm kind={kind} topic={topic} onSent={() => setSent(true)} />
      </div>
    </SiteSection>
  );
}

function RequestForm({
  kind,
  topic,
  onSent,
}: {
  kind: SiteRequestKind;
  topic?: Topic | undefined;
  onSent: () => void;
}) {
  const t = useTranslations("SiteForm");
  const page = useTranslations(kind === "demo" ? "Demo" : "Contact");
  const [consent, setConsent] = useState(false);
  const [failure, setFailure] = useState<Failure>();
  const [pending, start] = useTransition();
  const form = useRef<HTMLFormElement>(null);

  const send = (data: FormData) =>
    start(async () => {
      const result = await sendSiteRequestAction({ ...Object.fromEntries(data), kind, consent }).catch(
        (): Failure => ({ ok: false, reason: "unavailable" }),
      );
      if (result.ok) return onSent();
      setFailure(result);
      if (result.reason === "invalid") form.current?.querySelector<HTMLElement>(`#site-${result.field}`)?.focus();
    });

  const wrong = (field: SiteRequestField) => failure?.reason === "invalid" && failure.field === field;
  const error = (field: SiteRequestField) => (wrong(field) ? <FieldError>{t(`errors.${field}`)}</FieldError> : null);

  return (
    <Card size="form">
      {/* `post`: sent before the page is ready, the browser's own submit must not put the person's details in the address. */}
      <form ref={form} method="post" onSubmit={submitting(send)} noValidate>
        {failure ? <NotSent reason={failure.reason} /> : null}
        <FieldGroup gap={14} className="mb-1.5 max-md:mb-1.75">
          <Field data-invalid={wrong("name") || undefined}>
            <FieldLabel htmlFor="site-name">{t("name")}</FieldLabel>
            <Input id="site-name" name="name" required maxLength={200} autoComplete="name" />
            {error("name")}
          </Field>
          <Field data-invalid={wrong("email") || undefined}>
            <FieldLabel htmlFor="site-email">{t("email")}</FieldLabel>
            <Input id="site-email" name="email" type="email" required maxLength={254} autoComplete="email" />
            {error("email")}
          </Field>
          <Field data-invalid={wrong("company") || undefined}>
            <FieldLabel htmlFor="site-company">{t("company")}</FieldLabel>
            <Input id="site-company" name="company" required maxLength={200} autoComplete="organization" />
            {error("company")}
          </Field>
          {kind === "demo" ? (
            <>
              <Field>
                <FieldLabel htmlFor="site-sector">{t("sector")}</FieldLabel>
                <NativeSelect id="site-sector" name="sector" size="field" width="full">
                  {sectors.map((key) => (
                    <NativeSelectOption key={key} value={key}>
                      {t(`sectors.${key}`)}
                    </NativeSelectOption>
                  ))}
                </NativeSelect>
              </Field>
              <Field>
                <FieldLabel htmlFor="site-size">{t("size")}</FieldLabel>
                <NativeSelect id="site-size" name="size" size="field" width="full">
                  {sizes.map((key) => (
                    <NativeSelectOption key={key} value={key}>
                      {t(`sizes.${key}`)}
                    </NativeSelectOption>
                  ))}
                </NativeSelect>
              </Field>
            </>
          ) : (
            <Field>
              <FieldLabel htmlFor="site-topic">{t("topic")}</FieldLabel>
              <NativeSelect id="site-topic" name="topic" size="field" width="full" defaultValue={topic}>
                {topics.map((key) => (
                  <NativeSelectOption key={key} value={key}>
                    {t(`topics.${key}`)}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            </Field>
          )}
          <Field data-invalid={wrong("message") || undefined}>
            <FieldLabel htmlFor="site-message">{t("message")}</FieldLabel>
            <Textarea
              id="site-message"
              name="message"
              maxLength={2000}
              rows={4}
              text="field"
              className="min-h-27.5"
              placeholder={t("messageHint")}
            />
            {error("message")}
          </Field>
          {/* A trap for programs that fill every field: out of sight, out of the tab order, not read out. */}
          <div aria-hidden className="sr-only">
            <Input name="website" tabIndex={-1} autoComplete="off" />
          </div>
          <Field orientation="horizontal" gap={8} data-invalid={wrong("consent") || undefined}>
            <Checkbox
              size="sm"
              id="site-consent"
              checked={consent}
              onCheckedChange={(checked) => setConsent(checked === true)}
              required
            />
            <FieldLabel htmlFor="site-consent" tone="muted">
              <span>
                {t.rich("consent", {
                  privacy: (words) => (
                    <Button variant="link" render={<Link href="/legal/privacy" target="_blank" />}>
                      {words}
                    </Button>
                  ),
                })}
              </span>
            </FieldLabel>
          </Field>
          {error("consent")}
        </FieldGroup>
        <Button type="submit" disabled={pending}>
          {pending ? t("sending") : page("send")}
        </Button>
      </form>
    </Card>
  );
}

function NotSent({ reason }: { reason: Failure["reason"] }) {
  const t = useTranslations("SiteForm");
  return (
    <Alert variant="destructive" appearance="soft-tone">
      <Icon name="circle-alert" />
      <AlertTitle>{t(`${reason}Title`)}</AlertTitle>
      <AlertDescription>{t(`${reason}Text`)}</AlertDescription>
    </Alert>
  );
}

function Sent({ kind }: { kind: SiteRequestKind }) {
  const t = useTranslations("SiteForm");
  const page = useTranslations(kind === "demo" ? "Demo" : "Contact");
  const top = useRef<HTMLDivElement>(null);
  // The form is gone from under the reader: the thanks take the focus, and the page goes back to its top.
  useEffect(() => top.current?.focus(), []);
  return (
    <SiteSection>
      <div
        ref={top}
        tabIndex={-1}
        className="flex w-full max-w-140 scroll-mt-40 flex-col items-start gap-4 outline-none md:mx-auto md:my-15"
      >
        <Icon name="circle-check" size={36} />
        <SiteHeading level={1}>{page("sent")}</SiteHeading>
        <SiteLead>{t(kind === "demo" ? "sentText" : "sentTextContact")}</SiteLead>
        <div className="flex flex-wrap gap-2.5">
          <SiteButton href="/demo/widget">{t("tryWidget")}</SiteButton>
          <SiteButton variant="outline" href="/">
            {t("home")}
          </SiteButton>
        </div>
      </div>
    </SiteSection>
  );
}
