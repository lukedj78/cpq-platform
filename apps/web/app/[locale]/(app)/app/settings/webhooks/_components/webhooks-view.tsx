"use client";

import { Alert, AlertAction, AlertDescription, AlertTitle } from "@cpq-platform/ui/components/alert";
import { Badge } from "@cpq-platform/ui/components/badge";
import { Button } from "@cpq-platform/ui/components/button";
import { Checkbox, CheckboxGroup } from "@cpq-platform/ui/components/checkbox";
import { CodeBlock, CodeBlockContent } from "@cpq-platform/ui/components/code-block";
import { DescriptionItem, DescriptionList } from "@cpq-platform/ui/components/description-list";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@cpq-platform/ui/components/empty";
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@cpq-platform/ui/components/field";
import { Icon } from "@cpq-platform/ui/components/icon";
import { Input } from "@cpq-platform/ui/components/input";
import { Item, ItemActions, ItemContent, ItemDescription, ItemTitle } from "@cpq-platform/ui/components/item";
import { PageHeader } from "@cpq-platform/ui/components/page-header";
import { ResponsiveDialog } from "@cpq-platform/ui/components/responsive-dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@cpq-platform/ui/components/table";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { Link, useRouter } from "@/i18n/navigation";
import { submitting } from "@/lib/form";
import { createWebhookAction, retryWebhookAction, testWebhookAction } from "../actions";

const EVENTS = ["request.created", "quote.created", "quote.accepted", "model.published"] as const;
type EventKey = (typeof EVENTS)[number];
const eventKey = (e: EventKey) => e.replace(".", "_") as "request_created";

export interface EndpointRow {
  id: string;
  url: string;
  host: string;
  events: string;
  enabled: boolean;
  errors: number;
}

export interface DeliveryRow {
  id: string;
  when: string;
  whenShort: string;
  event: string;
  host: string;
  /** The HTTP status, "timeout" or "errore"; null while the first attempt has not run. */
  response: string | null;
  ok: boolean;
  duration: string;
}

/** Board C6: the endpoints with their state, the latest deliveries, and the alert when one stops answering. */
export function WebhooksView({
  endpoints,
  deliveries,
  alert,
}: {
  endpoints: EndpointRow[];
  deliveries: DeliveryRow[];
  alert: { endpointId: string; title: string; count: number } | null;
}) {
  const t = useTranslations("Webhooks");
  const router = useRouter();
  const [creating, setCreating] = useState(false);
  const [created, setCreated] = useState<{ name: string; secret: string; events: string[] } | null>(null);
  const [busy, startBusy] = useTransition();

  const state = (e: EndpointRow) =>
    !e.enabled ? (
      <Badge variant="neutral">{t("paused")}</Badge>
    ) : e.errors > 0 ? (
      <Badge variant="destructive">{t("errors", { count: e.errors })}</Badge>
    ) : (
      <Badge variant="success">{t("ok")}</Badge>
    );
  const response = (d: DeliveryRow) =>
    d.response === null ? (
      <Badge variant="neutral">{t("waiting")}</Badge>
    ) : (
      <Badge variant={d.ok ? "success" : "destructive"}>{d.response}</Badge>
    );
  const test = (id: string) =>
    startBusy(async () => {
      await testWebhookAction(id);
      router.refresh();
    });
  const newButton = (
    <Button onClick={() => setCreating(true)}>
      <Icon name="plus" />
      {t("new")}
    </Button>
  );

  return (
    <div className="flex flex-1 flex-col gap-5 max-md:gap-3.5">
      <PageHeader
        className="max-md:hidden"
        as="h2"
        size="section"
        title={t("title")}
        description={endpoints.length ? t("description") : t("descriptionShort")}
        actions={endpoints.length ? newButton : undefined}
      />
      {endpoints.length === 0 ? (
        <Empty>
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Icon name="workflow" />
            </EmptyMedia>
            <EmptyTitle>{t("emptyTitle")}</EmptyTitle>
            <EmptyDescription>{t("emptyDescription")}</EmptyDescription>
          </EmptyHeader>
          <EmptyContent>{newButton}</EmptyContent>
        </Empty>
      ) : (
        <>
          {alert ? (
            <Alert variant="destructive">
              <Icon name="circle-alert" />
              <AlertTitle>{alert.title}</AlertTitle>
              <AlertDescription>{t("failingDescription", { count: alert.count })}</AlertDescription>
              <AlertAction>
                <Button
                  variant="outline"
                  disabled={busy}
                  onClick={() =>
                    startBusy(async () => {
                      await retryWebhookAction(alert.endpointId);
                      router.refresh();
                    })
                  }
                >
                  <Icon name="refresh-cw" />
                  {t("retry")}
                </Button>
              </AlertAction>
            </Alert>
          ) : null}
          <div className="max-md:hidden">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("endpoint")}</TableHead>
                  <TableHead>{t("events")}</TableHead>
                  <TableHead>{t("state")}</TableHead>
                  <TableHead>
                    <span className="sr-only">{t("actions")}</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {endpoints.map((e) => (
                  <TableRow key={e.id}>
                    <TableCell mono>{e.url}</TableCell>
                    <TableCell>{e.events}</TableCell>
                    <TableCell>{state(e)}</TableCell>
                    <TableCell>
                      <Button variant="ghost" disabled={busy || !e.enabled} onClick={() => test(e.id)}>
                        <Icon name="play" />
                        {t("test")}
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <ul className="flex flex-col gap-3.5 md:hidden">
            {endpoints.map((e) => (
              <li key={e.id}>
                <Item variant="card" size="entry" className="w-full">
                  <ItemContent>
                    <ItemTitle>{e.host}</ItemTitle>
                    <ItemDescription size="detail">{e.events}</ItemDescription>
                  </ItemContent>
                  <ItemActions>{state(e)}</ItemActions>
                </Item>
              </li>
            ))}
          </ul>

          {deliveries.length ? (
            <section className="flex flex-col gap-5 max-md:gap-3.5" aria-labelledby="webhook-deliveries">
              <h3
                id="webhook-deliveries"
                className="text-body-lg font-label max-md:text-mono-label max-md:uppercase max-md:text-muted-foreground"
              >
                {t("deliveries")}
              </h3>
              <div className="max-md:hidden">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t("when")}</TableHead>
                      <TableHead>{t("event")}</TableHead>
                      <TableHead>{t("endpoint")}</TableHead>
                      <TableHead>{t("response")}</TableHead>
                      <TableHead>{t("duration")}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {deliveries.map((d) => (
                      <TableRow key={d.id}>
                        <TableCell mono>{d.when}</TableCell>
                        <TableCell>
                          <Link href={`/app/settings/webhooks/${d.id}`} className="text-foreground hover:underline">
                            {d.event}
                          </Link>
                        </TableCell>
                        <TableCell mono>{d.host}</TableCell>
                        <TableCell>{response(d)}</TableCell>
                        <TableCell mono>{d.duration}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              <ul className="flex flex-col gap-3.5 md:hidden">
                {deliveries.map((d) => (
                  <li key={d.id}>
                    <Item
                      variant="card"
                      size="entry"
                      className="w-full"
                      render={<Link href={`/app/settings/webhooks/${d.id}`} />}
                    >
                      <ItemContent>
                        <ItemTitle>{d.event}</ItemTitle>
                        <ItemDescription size="detail">{`${d.whenShort} · ${d.duration}`}</ItemDescription>
                      </ItemContent>
                      <ItemActions>{response(d)}</ItemActions>
                    </Item>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </>
      )}
      {/* The phone's bottom bar (C6 phone), as on G4; with nothing yet, the button is in the empty state. */}
      {endpoints.length ? (
        <div className="sticky bottom-0 -mx-4 mt-auto -mb-4 flex gap-2 border-t border-border bg-background px-4 pt-3 pb-7 md:hidden">
          <Button size="bar" onClick={() => setCreating(true)}>
            <Icon name="plus" />
            {t("new")}
          </Button>
        </div>
      ) : null}

      <NewEndpointDialog
        open={creating}
        onOpenChange={setCreating}
        onCreated={(c) => {
          setCreating(false);
          setCreated(c);
          router.refresh();
        }}
      />
      <ResponsiveDialog
        open={created !== null}
        onOpenChange={(open) => (open ? null : setCreated(null))}
        media={<Icon name="workflow" />}
        title={created?.name ? t("createdTitle", { name: created.name }) : t("createdTitleNoName")}
        size="form"
        footer={<Button onClick={() => setCreated(null)}>{t("copiedSecret")}</Button>}
      >
        {created ? <SecretBody secret={created.secret} events={created.events} /> : null}
      </ResponsiveDialog>
    </div>
  );
}

function SecretBody({ secret, events }: { secret: string; events: string[] }) {
  const t = useTranslations("Webhooks");
  const [copied, setCopied] = useState(false);
  return (
    <FieldGroup>
      <Alert variant="warning" appearance="soft-tone">
        <Icon name="triangle-alert" />
        <AlertTitle>{t("copyNowTitle")}</AlertTitle>
        <AlertDescription>{t("copyNowDescription")}</AlertDescription>
      </Alert>
      <CodeBlock variant="muted" size="sm">
        <CodeBlockContent wrap>{secret}</CodeBlockContent>
      </CodeBlock>
      <Button
        variant="outline"
        className="self-start"
        onClick={async () => {
          await navigator.clipboard.writeText(secret);
          setCopied(true);
        }}
      >
        <Icon name={copied ? "check" : "copy"} />
        {copied ? t("copied") : t("copy")}
      </Button>
      <DescriptionList>
        <DescriptionItem term={t("signature")}>{t("signatureValue")}</DescriptionItem>
        <DescriptionItem term={t("events")}>{events.join(" · ")}</DescriptionItem>
      </DescriptionList>
    </FieldGroup>
  );
}

function NewEndpointDialog({
  open,
  onOpenChange,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated: (c: { name: string; secret: string; events: string[] }) => void;
}) {
  const t = useTranslations("Webhooks");
  const [events, setEvents] = useState<EventKey[]>(["request.created", "quote.accepted"]);
  const [error, setError] = useState<"url" | "events" | "other" | null>(null);
  const [pending, startPending] = useTransition();

  function submit(formData: FormData) {
    const url = String(formData.get("url") ?? "");
    const description = String(formData.get("description") ?? "");
    setError(null);
    startPending(async () => {
      const r = await createWebhookAction({ url, description, events });
      if (r.ok) return onCreated(r.data);
      setError(r.field === "url" ? "url" : r.field === "events" ? "events" : "other");
    });
  }

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={onOpenChange}
      media={<Icon name="workflow" />}
      title={t("new")}
      size="form"
      footer={
        <>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            {t("cancel")}
          </Button>
          <Button type="submit" form="webhook-form" disabled={pending || events.length === 0}>
            <Icon name="plus" />
            {t("create")}
          </Button>
        </>
      }
    >
      <form id="webhook-form" onSubmit={submitting(submit)}>
        <FieldGroup>
          <Field data-invalid={error === "url" ? true : undefined}>
            <FieldLabel htmlFor="webhook-url">{t("url")}</FieldLabel>
            <Input
              id="webhook-url"
              name="url"
              type="url"
              required
              mono
              autoComplete="off"
              placeholder="https://"
              aria-invalid={error === "url" || undefined}
            />
            {error === "url" ? (
              <FieldError>{t("urlError")}</FieldError>
            ) : (
              <FieldDescription size="hint">{t("urlHint")}</FieldDescription>
            )}
          </Field>
          <Field>
            <FieldLabel htmlFor="webhook-name">{t("name")}</FieldLabel>
            <Input id="webhook-name" name="description" maxLength={200} autoComplete="off" />
          </Field>
          <FieldSet>
            <FieldLegend variant="label">{t("events")}</FieldLegend>
            <CheckboxGroup value={events} onValueChange={(v) => setEvents(v as EventKey[])}>
              {EVENTS.map((e) => (
                <Field key={e} orientation="horizontal">
                  <Checkbox id={`event-${e}`} value={e} />
                  <FieldContent>
                    <FieldLabel htmlFor={`event-${e}`}>
                      {t(`eventNames.${eventKey(e)}`)}{" "}
                      <code className="text-mono-label text-muted-foreground">{e}</code>
                    </FieldLabel>
                    <FieldDescription>{t(`eventHelp.${eventKey(e)}`)}</FieldDescription>
                  </FieldContent>
                </Field>
              ))}
            </CheckboxGroup>
            {error === "events" ? <FieldError>{t("eventsError")}</FieldError> : null}
          </FieldSet>
          {error === "other" ? <FieldError>{t("createError")}</FieldError> : null}
        </FieldGroup>
      </form>
    </ResponsiveDialog>
  );
}
