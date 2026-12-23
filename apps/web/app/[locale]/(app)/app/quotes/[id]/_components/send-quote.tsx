"use client";

import { Badge } from "@cpq-platform/ui/components/badge";
import { Button } from "@cpq-platform/ui/components/button";
import { Card, CardContent, CardHeader, CardTitle } from "@cpq-platform/ui/components/card";
import { Field, FieldError, FieldGroup, FieldLabel } from "@cpq-platform/ui/components/field";
import { Icon } from "@cpq-platform/ui/components/icon";
import { Input } from "@cpq-platform/ui/components/input";
import { Item, ItemActions, ItemContent, ItemMedia, ItemTitle } from "@cpq-platform/ui/components/item";
import { NativeSelect, NativeSelectOption } from "@cpq-platform/ui/components/native-select";
import { ResponsiveDialog } from "@cpq-platform/ui/components/responsive-dialog";
import { Textarea } from "@cpq-platform/ui/components/textarea";
import { useLocale, useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { useRouter } from "@/i18n/navigation";
import { recordQuoteOutcomeAction, sendQuoteAction } from "../../actions";

export interface SendQuoteProps {
  quoteId: string;
  code: string;
  pdf: string;
  /** Draft or expired: a quote that may go (again) to the customer. */
  canSend: boolean;
  reproducible: boolean;
  /** The standard opening of the email, which the seller may rewrite. */
  opening: string;
  /** The customer's address, when the quote has a customer with one: «A» starts with it. */
  to?: string | null;
}

/** Board G4's «Invio» card: the customer's address, the template, the PDF and «Invia», which opens G15. */
export function SendQuoteCard(props: SendQuoteProps) {
  const t = useTranslations("Quotes");
  const [to, setTo] = useState(props.to ?? "");
  const [open, setOpen] = useState(false);
  return (
    <Card size="board">
      <CardHeader>
        <CardTitle>{t("sending")}</CardTitle>
      </CardHeader>
      <CardContent gap="board" className="flex flex-col">
        <Field>
          <FieldLabel htmlFor="quote-to">{t("to")}</FieldLabel>
          <Input
            id="quote-to"
            type="email"
            placeholder={t("toPlaceholder")}
            value={to}
            onChange={(e) => setTo(e.target.value)}
            disabled={!props.canSend}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="quote-template">{t("template")}</FieldLabel>
          <NativeSelect id="quote-template" className="w-full" disabled={!props.canSend}>
            <NativeSelectOption>{t("templateStandard")}</NativeSelectOption>
          </NativeSelect>
        </Field>
        <span className="flex gap-2">
          <Button variant="outline" render={<a href={props.pdf} download={`${props.code}.pdf`} />}>
            <Icon name="download" />
            {t("download")}
          </Button>
          <Button disabled={!props.canSend || !to.trim()} onClick={() => setOpen(true)}>
            <Icon name="send" />
            {t("send")}
          </Button>
        </span>
      </CardContent>
      <SendQuoteDialog {...props} open={open} onOpenChange={setOpen} initialTo={to} />
    </Card>
  );
}

/** The phone's bar: «Invia» opens G15 as a drawer. */
export function SendQuoteBarButton(props: SendQuoteProps) {
  const t = useTranslations("Quotes");
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button size="bar" disabled={!props.canSend} onClick={() => setOpen(true)}>
        <Icon name="send" />
        {t("send")}
      </Button>
      <SendQuoteDialog {...props} open={open} onOpenChange={setOpen} initialTo={props.to ?? ""} />
    </>
  );
}

/** Board G15: to whom, copies, the template, the message and the PDF that goes with it. */
function SendQuoteDialog({
  quoteId,
  code,
  reproducible,
  opening,
  open,
  onOpenChange,
  initialTo,
}: SendQuoteProps & { open: boolean; onOpenChange: (open: boolean) => void; initialTo: string }) {
  const t = useTranslations("Quotes");
  const locale = useLocale();
  const router = useRouter();
  const [to, setTo] = useState(initialTo);
  const [cc, setCc] = useState("");
  const [message, setMessage] = useState(opening);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [seen, setSeen] = useState(open);
  // Each opening starts from the card's address.
  if (open !== seen) {
    setSeen(open);
    if (open) {
      setTo(initialTo);
      setError(null);
    }
  }
  const send = () =>
    start(async () => {
      const r = await sendQuoteAction({ quoteId, to, cc, message, locale });
      if (!r.ok) {
        setError(r.code === "invalid" ? t("sendInvalid") : r.code === "email" ? t("sendFailed") : t("sendConflict"));
        return;
      }
      onOpenChange(false);
      router.refresh();
    });
  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={onOpenChange}
      size="form"
      media={<Icon name="send" />}
      title={t("sendTitle")}
      footer={
        <>
          <Button variant="outline" className="max-md:hidden" onClick={() => onOpenChange(false)}>
            {t("cancel")}
          </Button>
          <Button disabled={pending || !to.trim()} onClick={send}>
            <Icon name="send" />
            {t("send")}
          </Button>
        </>
      }
    >
      <FieldGroup>
        <Field>
          <FieldLabel htmlFor="send-to">{t("to")}</FieldLabel>
          <Input id="send-to" type="email" value={to} onChange={(e) => setTo(e.target.value)} />
        </Field>
        <Field className="max-md:hidden">
          <FieldLabel htmlFor="send-cc">{t("cc")}</FieldLabel>
          <Input id="send-cc" type="email" multiple value={cc} onChange={(e) => setCc(e.target.value)} />
        </Field>
        <Field>
          <FieldLabel htmlFor="send-template">{t("templateShort")}</FieldLabel>
          <NativeSelect id="send-template" className="w-full">
            <NativeSelectOption>{t("templateStandard")}</NativeSelectOption>
          </NativeSelect>
        </Field>
        <Field className="max-md:hidden">
          <FieldLabel htmlFor="send-message">{t("message")}</FieldLabel>
          <Textarea id="send-message" rows={3} value={message} onChange={(e) => setMessage(e.target.value)} />
        </Field>
        <Item variant="outline" size="sm">
          <ItemMedia>
            <Icon name="file-text" />
          </ItemMedia>
          <ItemContent>
            <ItemTitle size="sm">
              <code className="font-mono font-normal">{`${code}.pdf`}</code>
            </ItemTitle>
          </ItemContent>
          {reproducible ? (
            <ItemActions className="max-md:hidden">
              <Badge variant="success">{t("reproducibleShort")}</Badge>
            </ItemActions>
          ) : null}
        </Item>
        {error ? <FieldError>{error}</FieldError> : null}
      </FieldGroup>
    </ResponsiveDialog>
  );
}

/** G4's Stato on a sent quote: the customer's answer, as the seller heard it. */
export function QuoteOutcome({
  quoteId,
  bar = false,
}: {
  quoteId: string /** In the phone's bottom bar (G4 Sp). */;
  bar?: boolean;
}) {
  const t = useTranslations("Quotes");
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState(false);
  const mark = (kind: "accepted" | "declined") =>
    start(async () => {
      const r = await recordQuoteOutcomeAction(quoteId, kind);
      setError(!r.ok);
      if (r.ok) router.refresh();
    });
  const declined = (
    <Button variant="outline" size={bar ? "bar" : undefined} disabled={pending} onClick={() => mark("declined")}>
      <Icon name="x" />
      {t("markDeclined")}
    </Button>
  );
  const accepted = (
    <Button variant="outline" size={bar ? "bar" : undefined} disabled={pending} onClick={() => mark("accepted")}>
      <Icon name="check" />
      {t("markAccepted")}
    </Button>
  );
  if (bar)
    return (
      <>
        {declined}
        {accepted}
        {error ? <FieldError className="sr-only">{t("outcomeFailed")}</FieldError> : null}
      </>
    );
  return (
    <div className="flex flex-col gap-2">
      <span className="flex gap-2">
        {accepted}
        {declined}
      </span>
      {error ? <FieldError>{t("outcomeFailed")}</FieldError> : null}
    </div>
  );
}
