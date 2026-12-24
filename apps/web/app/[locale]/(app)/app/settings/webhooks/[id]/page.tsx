import { can, webhookService } from "@cpq-platform/services";
import { Badge } from "@cpq-platform/ui/components/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@cpq-platform/ui/components/card";
import { CodeBlock, CodeBlockContent } from "@cpq-platform/ui/components/code-block";
import { DescriptionItem, DescriptionList } from "@cpq-platform/ui/components/description-list";
import { PageHeader } from "@cpq-platform/ui/components/page-header";
import { getLocale, getTranslations } from "next-intl/server";
import { FramePage } from "@/components/app/app-frame";
import { NoAccess } from "@/components/app/no-access";
import { getServiceContext } from "@/lib/server/context";
import { getDb } from "@/lib/server/db";
import { found } from "@/lib/server/found";
import { CopyCurl, RetryDelivery } from "../_components/delivery-buttons";

const DAY = 86_400_000;
/** For a shell: everything between single quotes, a quote closed, escaped and opened again. */
const quoted = (s: string) => `'${s.replaceAll("'", `'\\''`)}'`;

/** A value on one line with room to read it when it is short, else spread over lines. */
const spaced = (v: unknown): string =>
  Array.isArray(v)
    ? `[${v.map(spaced).join(", ")}]`
    : v !== null && typeof v === "object"
      ? `{ ${Object.entries(v)
          .map(([k, x]) => `${JSON.stringify(k)}: ${spaced(x)}`)
          .join(", ")} }`
      : JSON.stringify(v);
/** The event as the board writes it: one line for each of its fields. */
const readable = (event: Record<string, unknown>) =>
  `{ ${Object.entries(event)
    .map(([k, v]) => {
      const line = spaced(v);
      const value = line.length > 120 ? JSON.stringify(v, null, 2).replaceAll("\n", "\n  ") : line;
      return `${JSON.stringify(k)}: ${value}`;
    })
    .join(",\n  ")} }`;

/** Board C28: one delivery, the request as it was signed, the answer, and its attempts. */
export default async function DeliveryPage({ params }: PageProps<"/[locale]/app/settings/webhooks/[id]">) {
  const { id } = await params;
  const ctx = await getServiceContext();
  if (!can(ctx, "webhook:manage")) return <NoAccess role={ctx.role} needed="admin" support={ctx.readOnly ?? false} />;
  const [t, locale, d] = await Promise.all([
    getTranslations("WebhookDelivery"),
    getLocale(),
    found(webhookService.delivery(getDb(), ctx, id)),
  ]);
  const now = Date.now();
  const time = new Intl.DateTimeFormat(locale, { timeStyle: "medium", timeZone: "Europe/Rome" });
  const dated = new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    timeZone: "Europe/Rome",
  });
  const when = (at: Date) => (Math.abs(now - at.getTime()) < DAY ? time : dated).format(at);
  const outcome = (a: { status: number | null; error: string | null }) =>
    a.status !== null ? String(a.status) : /timeout|aborted/i.test(a.error ?? "") ? t("timeout") : t("error");
  const last = d.attemptLog.at(-1);
  const delivered = d.status === "delivered";
  const duration =
    d.durationMs === null
      ? ""
      : ` · ${new Intl.NumberFormat(locale, { useGrouping: "always" }).format(d.durationMs)} ms`;
  const tone = delivered ? "success" : last ? "destructive" : "neutral";
  // The event's id is long: its first characters tell it from the others, the request below has it whole.
  const event = d.eventId.length > 12 ? `${d.eventId.slice(0, 8)}…` : d.eventId;
  const target = new URL(d.url);
  const { data, ...envelope } = JSON.parse(d.request.body) as Record<string, unknown>;
  const body = readable({ ...envelope, data });
  const curl = [
    `curl -X POST ${quoted(d.url)}`,
    ...Object.entries(d.request.headers).map(([k, v]) => `-H ${quoted(`${k}: ${v}`)}`),
    `--data-raw ${quoted(d.request.body)}`,
  ].join(" \\\n  ");
  const next = d.nextAttemptAt ? when(d.nextAttemptAt) : t("none");
  const nextShort = next.replace(/(\d+:\d+):\d+/, "$1");
  const retries = !delivered && !ctx.readOnly;
  return (
    <>
      <FramePage crumb={event} title={event} detail={d.eventType} back="/app/settings/webhooks" />
      <div className="flex flex-col gap-5 max-md:hidden">
        <PageHeader
          as="h2"
          size="section"
          title={`${t("title", { id: event })} · ${d.eventType}`}
          status={<Badge variant={tone}>{last ? outcome(last) : t("waiting")}</Badge>}
          actions={<CopyCurl command={curl} />}
        />
        <div className="grid grid-cols-2 items-start gap-5">
          <div className="flex min-w-0 flex-col gap-3">
            <h3 className="mb-1.5 text-label font-medium">{t("request")}</h3>
            <CodeBlock variant="inverted" size="request">
              <CodeBlockContent wrap>{`POST ${target.pathname}${target.search}
webhook-signature: ${d.request.headers["webhook-signature"]?.slice(0, 24)}…

${body}`}</CodeBlockContent>
            </CodeBlock>
            <h3 className="mb-1.5 text-label font-medium">{t("response")}</h3>
            <CodeBlock variant={delivered ? "good" : last ? "bad" : "muted"} size="request">
              <CodeBlockContent wrap>
                {!last
                  ? t("notSent")
                  : [
                      last.status === null ? `${t("noResponse")}${duration}` : `HTTP ${last.status}${duration}`,
                      last.status === null ? last.error : d.responseBody,
                    ]
                      .filter(Boolean)
                      .join("\n")}
              </CodeBlockContent>
            </CodeBlock>
          </div>
          <Card size="board">
            <CardHeader>
              <CardTitle>{t("attempts")}</CardTitle>
            </CardHeader>
            <CardContent gap="board" className="flex flex-col">
              <DescriptionList>
                {d.attemptLog.map((a, i) => (
                  <DescriptionItem key={a.at.getTime()} term={t("attempt", { number: i + 1 })}>
                    {`${when(a.at)} · ${outcome(a)}`}
                  </DescriptionItem>
                ))}
                {delivered ? null : <DescriptionItem term={t("next")}>{next}</DescriptionItem>}
              </DescriptionList>
              {retries ? <RetryDelivery id={d.id} /> : null}
            </CardContent>
          </Card>
        </div>
      </div>
      <div className="flex flex-1 flex-col gap-3.5 md:hidden">
        <Badge variant={tone} className="w-full justify-start">
          {last ? `${outcome(last)}${duration}` : t("waiting")}
        </Badge>
        <CodeBlock variant="inverted" size="request">
          <CodeBlockContent wrap>{readable(envelope)}</CodeBlockContent>
        </CodeBlock>
        <DescriptionList>
          <DescriptionItem term={t("attempts")}>{d.attemptLog.length}</DescriptionItem>
          {delivered ? null : <DescriptionItem term={t("next")}>{nextShort}</DescriptionItem>}
        </DescriptionList>
        {retries ? (
          <div className="sticky bottom-0 -mx-4 mt-auto -mb-4 flex flex-col gap-2 border-t border-border bg-background px-4 pt-3 pb-7">
            <RetryDelivery id={d.id} bar />
          </div>
        ) : null}
      </div>
    </>
  );
}
