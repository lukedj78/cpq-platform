"use client";

import {
  buildScene,
  type DraftDocument,
  describeVisual,
  type OrgPriceList,
  type PartLibrary,
  type SceneSpec,
  type Selections,
  sectionOf,
} from "@cpq-platform/engine";
import { Alert, AlertDescription, AlertTitle } from "@cpq-platform/ui/components/alert";
import { Button } from "@cpq-platform/ui/components/button";
import { Card, CardContent } from "@cpq-platform/ui/components/card";
import { Checkbox } from "@cpq-platform/ui/components/checkbox";
import { DescriptionItem, DescriptionList } from "@cpq-platform/ui/components/description-list";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@cpq-platform/ui/components/empty";
import { Field, FieldError, FieldGroup, FieldLabel } from "@cpq-platform/ui/components/field";
import { Icon } from "@cpq-platform/ui/components/icon";
import { Input } from "@cpq-platform/ui/components/input";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@cpq-platform/ui/components/input-group";
import { PageHeader } from "@cpq-platform/ui/components/page-header";
import { ResponsiveDialog } from "@cpq-platform/ui/components/responsive-dialog";
import { SectionPlan } from "@cpq-platform/ui/components/section-plan";
import {
  Stepper,
  StepperItem,
  StepperList,
  StepperProgress,
  StepperStep,
  StepperTitle,
} from "@cpq-platform/ui/components/stepper";
import { Textarea } from "@cpq-platform/ui/components/textarea";
import { offerAgentBridgeToParent, setAgentFact, startAgentBridge } from "@cpq-platform/ui/lib/agent-bridge";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useMemo, useState, useTransition } from "react";
import { AttributeField, NumberField } from "@/components/configure/attribute-field";
import { SceneView } from "@/components/configure/scene-view";
import { useConfiguration } from "@/components/configure/use-configuration";
import { submitting } from "@/lib/form";
import { minorToDecimal } from "@/lib/model/money";
import { shareLink, shareToken } from "@/lib/widget/share";
import { sendWidgetRequestAction, type WidgetRequestResult } from "../actions";
import { Resume } from "./resume";

type View = "configure" | "request" | { code: string; email: string };

/**
 * Boards H1 → H2 → H3: the configurator on the customer's site. The engine runs in the end customer's browser, so
 * every choice moves the indicative price at once (where the organization shows it); the request is priced again
 * on the server. Inside an iframe, the page tells widget.js its height so the frame grows with it.
 */
export function Widget({
  organizationSlug,
  organizationName,
  productKey,
  productName,
  versionId,
  document,
  orgPriceList,
  library = null,
  initial,
  dropped = [],
  sharePage = null,
  showPrice,
  today,
}: {
  organizationSlug: string;
  organizationName: string;
  productKey: string;
  productName: string;
  versionId: string;
  document: DraftDocument;
  /** The organization's price list for everyone (ADR 0020), as the request is priced. */
  orgPriceList: OrgPriceList | null;
  /** The pack's part library, when the product has a 3D (F3.10.6). */
  library?: PartLibrary | null;
  /** The choices a shared link carries (F6.8.6): the widget opens on them. */
  initial?: Selections;
  /** The questions whose answer in that link this version no longer has: asked again, and said so. */
  dropped?: string[];
  /** The customer's page around the widget, where shared links go; the widget's own page when null. */
  sharePage?: string | null;
  showPrice: boolean;
  today: string;
}) {
  const t = useTranslations("Widget");
  const ct = useTranslations("Configure");
  const c = useConfiguration(document, today, orgPriceList, initial);
  const [view, setView] = useState<View>("configure");
  const [sharing, setSharing] = useState(false);
  useFrameHeight();
  // F3.10.6: the product in 3D, as in the app's configurator (board G27): the same engine description drawn with
  // the pack's parts, deterministic. While the choices do not hold together it keeps the last whole product.
  const visual = useMemo(() => describeVisual(c.cm, c.selections), [c.cm, c.selections]);
  const fresh = useMemo(
    () => (library && !("error" in visual) ? buildScene(visual, library) : null),
    [visual, library],
  );
  const [whole, setWhole] = useState<SceneSpec | null>(null);
  const complete = fresh !== null && !fresh.meshes.some((m) => m.pending);
  if (complete && whole !== fresh) setWhole(fresh);
  const scene = fresh === null || (!complete && fresh.view) ? (whole ?? fresh) : fresh;
  // The view comes close to the piece of the last choice, on its step only (as in the app).
  const [touched, setTouched] = useState<{ step: string | undefined; attr: string } | null>(null);
  const choose = (id: string, v: Parameters<typeof c.set>[1]) => {
    c.set(id, v);
    setTouched({ step: c.current?.id, attr: id });
  };
  const focus = touched && touched.step === c.current?.id ? [touched.attr] : undefined;
  const label = ct("view3dLabel", { product: productName });
  // Where 3D can't run, the architect's plan of the same scene stands in its place, as in the app (F3.8.2).
  const locale = useLocale();
  const section = useMemo(() => (scene ? sectionOf(scene) : null), [scene]);
  const mm = (n: number) => `${new Intl.NumberFormat(locale, { useGrouping: "always" }).format(n)} mm`;
  const plan =
    section && scene ? (
      <SectionPlan
        label={ct("drawingLabel", { product: productName })}
        bounds={section.bounds}
        shapes={section.shapes}
        swings={section.swings}
        slides={section.slides}
        seeThrough={Object.entries(scene.materials)
          .filter(([, m]) => (m.alpha ?? 1) < 0.5)
          .map(([k]) => k)}
        widthLabel={mm(section.bounds.max[0] - section.bounds.min[0])}
        depth={section.depth}
        depthLabel={mm(section.depth[1] - section.depth[0])}
        caption={[ct("plan").toLocaleUpperCase(locale), productName].join(" · ")}
        note={ct("sectionNote", { height: mm(section.height), cut: mm(section.cut) })}
        className="min-h-0 flex-1"
      />
    ) : undefined;
  // ADR 0019: an agent may choose for the customer; consent and Send stay theirs (data-agent-confirm below).
  // Framed by widget.js, the bridge is offered to the customer's page, which publishes it through WebMCP.
  useEffect(() => {
    void startAgentBridge().then(() => offerAgentBridgeToParent());
  }, []);
  // The price an agent reads (ADR 0019): the same figure the customer sees, as a number and a currency, or why there is
  // none. Hidden prices stay hidden.
  const priceLabel = t("indicativePrice");
  const gross = showPrice && c.quote.ok ? c.quote.gross : null;
  const currency = showPrice && c.quote.ok ? c.quote.currency : null;
  const priceText = gross !== null ? c.money(gross) : null;
  const noPrice = showPrice ? ct("priceUnavailable") : t("priceInQuote", { organization: organizationName });
  useEffect(() => {
    setAgentFact("price", {
      label: priceLabel,
      value:
        gross !== null && currency
          ? { amount: minorToDecimal(gross), currency, text: priceText, vatIncluded: true, indicative: true }
          : { amount: null, reason: noPrice },
    });
  }, [priceLabel, gross, currency, priceText, noPrice]);

  const values = c.steps
    .flatMap((s) => s.attrs)
    .map((id) => {
      const def = c.defs.get(id);
      // What the customer chose, or what the engine decided for them: both go into the quote.
      const v = c.selections[id] ?? c.stateOf(id)?.value;
      if (!def || v === undefined || v === "" || v === false || !c.shownAttr(id)) return null;
      let text: string;
      if (def.type === "enum") text = def.options.find((o) => o.id === v)?.label ?? String(v);
      else if (def.type === "multiEnum" && Array.isArray(v))
        text = v.map((x) => def.options.find((o) => o.id === x)?.label ?? x).join(", ");
      else if (def.type === "boolean") text = ct("yes");
      else if (typeof v === "number") text = `${c.number(v)}${def.type === "quantity" ? ` ${def.unit}` : ""}`;
      else text = String(v);
      return { id, label: def.label ?? id, text, mono: typeof v === "number" };
    })
    .filter((x) => x !== null);

  const price =
    showPrice && c.quote.ok ? (
      <>
        <p className="flex items-baseline gap-2">
          <span className="flex-1 text-label text-muted-foreground">{t("indicativePrice")}</span>
          <span className="font-mono text-figure-lg font-medium tracking-tight tabular-nums">
            {c.money(c.quote.gross)}
          </span>
        </p>
        <p className="text-caption text-muted-foreground">{t("indicativeHint")}</p>
      </>
    ) : (
      <p className="text-label text-secondary-foreground">
        {showPrice ? t("priceSoon") : t("priceInQuote", { organization: organizationName })}
      </p>
    );

  const canRequest = c.valid;
  // Why the request waits: answers missing, or answers that don't hold together (and which to change).
  const clashing = c.evaluation.violations.flatMap((v) =>
    Object.keys(v.values).flatMap((id) => (c.shownAttr(id) ? [c.defs.get(id)?.label ?? id] : [])),
  );
  const waiting =
    c.evaluation.status === "invalid" && clashing.length
      ? t("fixFirst", { list: [...new Set(clashing)].join(", ") })
      : t("completeFirst");
  // What a link carries: every answer as it stands, the ones the engine proposed too, so a later version proposing
  // something else still reopens the same product.
  const asItStands = Object.fromEntries(
    c.steps
      .flatMap((s) => s.attrs)
      .flatMap((id) => {
        const v = c.selections[id] ?? (c.shownAttr(id) ? c.stateOf(id)?.value : undefined);
        return v === undefined ? [] : [[id, v]];
      }),
  ) as Selections;
  const last = c.index >= c.shown.length - 1;

  // F6.8.6 (board H9): the configuration as a link, to send or to open again later.
  const share = (
    <ShareDialog
      open={sharing}
      onOpenChange={setSharing}
      selections={asItStands}
      page={sharePage}
      productName={productName}
      organizationName={organizationName}
    />
  );

  if (typeof view === "object")
    return (
      <main className="flex min-h-dvh items-center justify-center bg-background p-6">
        <Sent code={view.code} email={view.email} organizationName={organizationName} />
        {share}
      </main>
    );

  // Board H7: the measures and the chosen options, enough for the person to know their own.
  const resume = (
    <Resume
      organizationSlug={organizationSlug}
      productKey={productKey}
      describe={(s) =>
        [
          productName,
          ...c.steps
            .flatMap((x) => x.attrs)
            .flatMap((id) => (s[id] === undefined || typeof s[id] === "boolean" ? [] : [c.say(id, s[id])])),
        ]
          .slice(0, 5)
          .join(" · ")
      }
    />
  );

  const summary = (
    <aside
      aria-label={t("summary")}
      className="flex w-105 flex-none flex-col gap-3.5 border-s border-border bg-muted/30 p-5 max-md:hidden"
    >
      <p className="font-mono text-mono-label font-medium tracking-wide text-muted-foreground uppercase">
        {productName}
      </p>
      {values.length ? (
        <DescriptionList>
          {values.map((v) => (
            <DescriptionItem key={v.id} term={v.label} mono={v.mono}>
              {v.text}
            </DescriptionItem>
          ))}
        </DescriptionList>
      ) : (
        <p className="text-label text-muted-foreground">{t("nothingYet")}</p>
      )}
      {price}
      {view === "configure" ? (
        <div className="mt-auto flex flex-col gap-2">
          <Button size="lg" disabled={!canRequest} onClick={() => setView("request")}>
            {t("requestQuote")}
          </Button>
          {canRequest ? null : <p className="text-caption text-muted-foreground">{waiting}</p>}
          <Button variant="outline" onClick={() => setSharing(true)}>
            <Icon name="share" />
            {t("share")}
          </Button>
          {resume}
        </div>
      ) : null}
    </aside>
  );

  return (
    <main className="flex min-h-dvh bg-background">
      <div className="flex min-w-0 flex-1 flex-col gap-4 px-7 py-6 max-md:gap-3.5 max-md:px-4 max-md:pt-4 max-md:pb-0">
        {view === "request" ? (
          <RequestForm
            organizationSlug={organizationSlug}
            organizationName={organizationName}
            productKey={productKey}
            versionId={versionId}
            selections={c.selections}
            onBack={() => setView("configure")}
            onSent={(r) => setView(r)}
          />
        ) : (
          <>
            <Stepper
              variant="rail"
              order={c.order}
              completed={c.completed}
              incomplete={c.incomplete}
              labels={{ completed: ct("stepDone"), incomplete: ct("stepIncomplete") }}
              value={c.current?.id}
              onValueChange={(v) => c.go(c.order.indexOf(v))}
              className="max-md:hidden"
            >
              <StepperList>
                {c.shown.map((s) => (
                  <StepperItem key={s.id} value={s.id} disabled={c.way.closed.includes(s.id)}>
                    <StepperStep>
                      <StepperTitle>{s.label}</StepperTitle>
                    </StepperStep>
                  </StepperItem>
                ))}
              </StepperList>
            </Stepper>
            <Stepper variant="rail" order={c.order} value={c.current?.id} interactive={false} className="md:hidden">
              <StepperProgress>
                {({ index: i, count }) => ct("stepOfTitle", { index: i + 1, count, title: c.shown[i]?.label ?? "" })}
              </StepperProgress>
            </Stepper>
            {dropped.length ? (
              <Alert variant="warning">
                <Icon name="triangle-alert" />
                <AlertTitle>{t("droppedTitle")}</AlertTitle>
                <AlertDescription>
                  {t("droppedText", { list: dropped.join(", "), count: dropped.length })}
                </AlertDescription>
              </Alert>
            ) : null}
            {/* Board H10: the product in 3D above the step, on a computer and on a phone. */}
            {scene ? (
              <SceneView
                spec={scene}
                label={label}
                focus={focus}
                fallback={plan}
                publicSite
                className="h-60 flex-none md:h-82.5"
              />
            ) : null}
            {c.current ? <PageHeader size="step" as="h2" title={c.current.label} className="max-md:hidden" /> : null}

            {/* The step's fields, named by the step, so an agent can write "Materiale > Profilo" (ADR 0019). */}
            <section aria-label={c.current?.label} className="contents">
              {c.measures.length ? (
                <div className="grid gap-3.5 md:grid-cols-2">
                  {c.measures.map((id) => {
                    const def = c.defs.get(id);
                    const state = c.stateOf(id);
                    if (!def || !state) return null;
                    return (
                      <NumberField
                        key={id}
                        def={def}
                        state={state}
                        selected={c.typed(id)}
                        onChange={(v) => choose(id, v)}
                        why={c.why}
                        named={false}
                        number={c.number}
                      />
                    );
                  })}
                </div>
              ) : null}

              <FieldGroup gap={16}>
                {c.own.map((id) => {
                  const def = c.question(id);
                  const state = c.stateOf(id);
                  if (!def || !state) return null;
                  return (
                    <AttributeField
                      key={id}
                      titled={c.own.length + c.measures.length > 1}
                      def={def}
                      state={state}
                      selected={c.typed(id)}
                      onChange={(v) => choose(id, v)}
                      why={c.why}
                      named={false}
                      number={c.number}
                      // The end customer sees the price as a whole, never what each option adds.
                      delta={() => null}
                      wayTo={c.wayTo}
                      organizationName={organizationName}
                    />
                  );
                })}
              </FieldGroup>
            </section>
            {c.way.missing.length ? (
              <p className="text-caption text-warning">
                {ct("missingToGoOn", { list: c.way.missing.map((a) => a.label ?? a.id).join(", ") })}
              </p>
            ) : null}

            {c.index === 0 ? <div className="md:hidden">{resume}</div> : null}

            <div className="mt-auto flex gap-2 max-md:hidden">
              <Button variant="outline" size="lg" disabled={c.index === 0} onClick={() => c.go(c.index - 1)}>
                {ct("back")}
              </Button>
              <span className="flex-1" />
              {last ? null : (
                <Button size="lg" disabled={c.way.stuck} onClick={() => c.go(c.index + 1)}>
                  {ct("next")}
                </Button>
              )}
            </div>

            {/* The phone's bar: the price as it stands and the way on. */}
            <div className="sticky bottom-0 -mx-4 mt-auto flex items-center gap-3 border-t border-border bg-background px-4 pt-3 pb-7 md:hidden">
              {/* Back a step: not on board H1's phone, added at Luca's request (2026-12-23) so a wrong step can be fixed. */}
              {c.index > 0 ? (
                <Button variant="outline" size="icon-bar" aria-label={ct("back")} onClick={() => c.go(c.index - 1)}>
                  <Icon name="chevron-left" />
                </Button>
              ) : null}
              <span className="flex min-w-0 flex-1 flex-col">
                {showPrice && c.quote.ok ? (
                  <>
                    <span className="font-mono text-subheading font-medium tabular-nums">{c.money(c.quote.gross)}</span>
                    <span className="text-caption text-muted-foreground">{t("indicativeShort")}</span>
                  </>
                ) : (
                  <span className="text-caption text-muted-foreground">
                    {ct("stepOf", { index: c.index + 1, count: c.shown.length })}
                  </span>
                )}
              </span>
              {last ? (
                <Button size="lg" disabled={!canRequest} onClick={() => setView("request")}>
                  {t("requestQuote")}
                </Button>
              ) : (
                <Button size="lg" disabled={c.way.stuck} onClick={() => c.go(c.index + 1)}>
                  {ct("next")}
                </Button>
              )}
            </div>
          </>
        )}
      </div>
      {summary}
      {share}
    </main>
  );
}

/** Board H2: where the quote goes. Each check here is the server's too; the server has the last word. */
function RequestForm({
  organizationSlug,
  organizationName,
  productKey,
  versionId,
  selections,
  onBack,
  onSent,
}: {
  organizationSlug: string;
  organizationName: string;
  productKey: string;
  versionId: string;
  selections: Record<string, unknown>;
  onBack: () => void;
  onSent: (r: { code: string; email: string }) => void;
}) {
  const t = useTranslations("Widget");
  const locale = useLocale();
  const [pending, start] = useTransition();
  const [result, setResult] = useState<Extract<WidgetRequestResult, { ok: false }> | null>(null);
  const [consent, setConsent] = useState(false);

  function send(form: FormData) {
    const get = (k: string) => String(form.get(k) ?? "");
    setResult(null);
    start(async () => {
      const r = await sendWidgetRequestAction({
        organizationSlug,
        productKey,
        versionId,
        selections: selections as never,
        contact: {
          name: get("name"),
          email: get("email"),
          phone: get("phone"),
          postcode: get("postcode"),
          message: get("message"),
          consent,
        },
        locale,
        // The browser could not prove itself, or the network is gone: said in the form, which keeps what was written.
      }).catch((): WidgetRequestResult => ({ ok: false, reason: "unverified" }));
      if (r.ok) onSent({ code: r.code, email: r.email });
      else setResult(r);
    });
  }

  const bad = (field: string) => result?.reason === "invalid" && result.field === field;
  return (
    <form onSubmit={submitting(send)} className="flex flex-1 flex-col gap-4">
      <PageHeader size="step" as="h2" title={t("requestTitle")} />
      {result ? (
        <Alert inset variant="destructive">
          <AlertTitle>{t(`errors.${result.reason}.title`)}</AlertTitle>
          <AlertDescription>{t(`errors.${result.reason}.text`)}</AlertDescription>
        </Alert>
      ) : null}
      <FieldGroup gap={16}>
        <div className="grid gap-3.5 md:grid-cols-2">
          <Field data-invalid={bad("name") || undefined}>
            <FieldLabel htmlFor="w-name">{t("name")}</FieldLabel>
            <Input id="w-name" name="name" required maxLength={200} autoComplete="name" />
            {bad("name") ? <FieldError>{t("nameError")}</FieldError> : null}
          </Field>
          <Field data-invalid={bad("email") || undefined}>
            <FieldLabel htmlFor="w-email">{t("email")}</FieldLabel>
            <Input id="w-email" name="email" type="email" required maxLength={254} autoComplete="email" />
            {bad("email") ? <FieldError>{t("emailError")}</FieldError> : null}
          </Field>
          <Field>
            <FieldLabel htmlFor="w-phone">{t("phone")}</FieldLabel>
            <Input id="w-phone" name="phone" type="tel" maxLength={40} autoComplete="tel" />
          </Field>
          <Field>
            <FieldLabel htmlFor="w-postcode">{t("postcode")}</FieldLabel>
            <Input id="w-postcode" name="postcode" maxLength={20} autoComplete="postal-code" />
          </Field>
        </div>
        <Field>
          <FieldLabel htmlFor="w-message">{t("message")}</FieldLabel>
          <Textarea id="w-message" name="message" maxLength={2000} rows={3} />
        </Field>
        <Field
          orientation="horizontal"
          data-invalid={bad("consent") || undefined}
          data-agent-confirm={t("agentConsent")}
        >
          <Checkbox id="w-consent" checked={consent} onCheckedChange={(v) => setConsent(v === true)} required />
          <FieldLabel htmlFor="w-consent">{t("consent", { organization: organizationName })}</FieldLabel>
        </Field>
      </FieldGroup>
      <div className="mt-auto flex gap-2 max-md:flex-col-reverse max-md:pb-7">
        <Button type="button" variant="outline" size="lg" onClick={onBack}>
          {t("backToConfiguration")}
        </Button>
        <span className="flex-1" />
        <Button type="submit" size="lg" disabled={pending || !consent} data-agent-confirm={t("agentSend")}>
          {pending ? t("sending") : t("send")}
        </Button>
      </div>
    </form>
  );
}

/** Board H3: sent, with the configuration's code to quote in the shop or on the phone. */
function Sent({ code, email, organizationName }: { code: string; email: string; organizationName: string }) {
  const t = useTranslations("Widget");
  const [copied, setCopied] = useState(false);
  return (
    <Empty>
      <EmptyHeader>
        <EmptyMedia variant="circle">
          <Icon name="circle-check" />
        </EmptyMedia>
        <EmptyTitle>{t("sentTitle")}</EmptyTitle>
        <EmptyDescription>{t("sentText", { organization: organizationName, email })}</EmptyDescription>
      </EmptyHeader>
      {code ? (
        <Card size="xs">
          <CardContent className="flex items-center" gap="md">
            <span className="whitespace-nowrap text-label text-muted-foreground">{t("yourCode")}</span>
            <span className="whitespace-nowrap font-mono text-lg tracking-tight">{code}</span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigator.clipboard?.writeText(code).then(() => setCopied(true))}
            >
              <Icon name={copied ? "check" : "copy"} />
              {copied ? t("copied") : t("copy")}
            </Button>
          </CardContent>
        </Card>
      ) : null}
      <p className="text-caption text-muted-foreground">{t("codeHint")}</p>
    </Empty>
  );
}

/**
 * Board H9: the link that opens the widget on these choices, to copy or send. It holds the choices, not a stored
 * configuration (`lib/widget/share`). Not drawn as a QR code yet.
 */
function ShareDialog({
  open,
  onOpenChange,
  selections,
  page,
  productName,
  organizationName,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  selections: Selections;
  page: string | null;
  productName: string;
  organizationName: string;
}) {
  const t = useTranslations("Widget");
  const [copied, setCopied] = useState(false);
  const [link, setLink] = useState("");
  useEffect(() => {
    if (!open) return;
    setCopied(false);
    setLink(shareLink(shareToken(selections), page, window.location.href));
  }, [open, selections, page]);
  const subject = t("shareSubject", { product: productName, organization: organizationName });
  return (
    <ResponsiveDialog open={open} onOpenChange={onOpenChange} title={t("shareTitle")} description={t("shareText")}>
      <div className="flex flex-col gap-3 pb-4">
        <InputGroup>
          <InputGroupInput readOnly value={link} aria-label={t("shareLink")} />
          <InputGroupAddon align="inline-end">
            <InputGroupButton onClick={() => navigator.clipboard?.writeText(link).then(() => setCopied(true))}>
              <Icon name={copied ? "check" : "copy"} />
              {copied ? t("copied") : t("copy")}
            </InputGroupButton>
          </InputGroupAddon>
        </InputGroup>
        {copied ? (
          <p role="status" className="text-label text-success">
            {t("linkCopied")}
          </p>
        ) : null}
        <div className="flex gap-2">
          <Button
            variant="outline"
            render={<a href={`mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(link)}`} />}
          >
            <Icon name="mail" />
            {t("shareEmail")}
          </Button>
          <Button variant="outline" render={<a href={`sms:?&body=${encodeURIComponent(`${subject} ${link}`)}`} />}>
            <Icon name="message-square" />
            {t("shareMessage")}
          </Button>
        </div>
      </div>
    </ResponsiveDialog>
  );
}

/** Inside widget.js's iframe: tells the page around it how tall the widget is, on every change of size. */
function useFrameHeight() {
  useEffect(() => {
    if (window.parent === window) return;
    const post = () =>
      window.parent.postMessage({ type: "cpq-widget:height", height: document.documentElement.scrollHeight }, "*");
    const ro = new ResizeObserver(post);
    ro.observe(document.body);
    post();
    return () => ro.disconnect();
  }, []);
}
