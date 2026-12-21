"use client";

import type { BrandFont, BrandLogo, BrandSettings } from "@cpq-platform/services";
import { Alert, AlertDescription, AlertTitle } from "@cpq-platform/ui/components/alert";
import { Badge } from "@cpq-platform/ui/components/badge";
import { BrandPreviewApp, BrandPreviewMail } from "@cpq-platform/ui/components/brand-preview";
import { BrandScope } from "@cpq-platform/ui/components/brand-scope";
import { Button } from "@cpq-platform/ui/components/button";
import { Card, CardContent, CardHeader, CardTitle } from "@cpq-platform/ui/components/card";
import { ColorInput } from "@cpq-platform/ui/components/color-input";
import { Field, FieldContent, FieldDescription, FieldError, FieldLabel } from "@cpq-platform/ui/components/field";
import { Icon } from "@cpq-platform/ui/components/icon";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from "@cpq-platform/ui/components/item";
import { Logo } from "@cpq-platform/ui/components/logo";
import { NativeSelect, NativeSelectOption } from "@cpq-platform/ui/components/native-select";
import { PageHeader } from "@cpq-platform/ui/components/page-header";
import { SegmentedControl, SegmentedControlItem } from "@cpq-platform/ui/components/segmented-control";
import { Switch } from "@cpq-platform/ui/components/switch";
import { useTranslations } from "next-intl";
import { useId, useRef, useState, useTransition } from "react";
import { saveBrandAction, type UploadLogoResult, uploadLogoAction } from "../actions";

/** The choices the service accepts (packages/services brand.ts); the form offers no other. */
const fonts: BrandFont[] = ["geist", "inter", "ibm-plex-sans", "source-sans-3", "work-sans"];
const radii = [0, 4, 8, 12] as const;
/** What the preview wears while no colour of the organization's own is set: the platform's. */
const PLATFORM = "#533afd";
const HEX = /^#[0-9a-f]{6}$/i;

type Draft = Omit<BrandSettings, "primary" | "accent"> & { primary: string; accent: string };
type Problem = { field: "primary" | "accent"; ratio?: number } | { field: "general" };

const toDraft = (b: BrandSettings): Draft => ({ ...b, primary: b.primary ?? "", accent: b.accent ?? "" });
/** A colour half typed is no colour yet: the preview keeps the last whole one. */
const whole = (c: string) => (HEX.test(c) ? c.toLowerCase() : null);

/**
 * Wireframe C38: the logos, the colours and style, and where the brand applies, beside a preview that wears the
 * draft. "Salva e pubblica" saves it; the server refuses a primary colour that can't carry white text (state Er).
 */
export function BrandForm({
  initial,
  organizationName,
  productName,
}: {
  initial: BrandSettings;
  organizationName: string;
  productName: string;
}) {
  const t = useTranslations("Brand");
  const id = useId();
  const [saved, setSaved] = useState(() => toDraft(initial));
  const [draft, setDraft] = useState(saved);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [done, setDone] = useState(false);
  const [view, setView] = useState<"app" | "email">("app");
  const [phonePreview, setPhonePreview] = useState(false);
  const [pending, start] = useTransition();
  const fileInput = useRef<HTMLInputElement>(null);
  const target = useRef<BrandLogo>("logoLight");
  const [uploading, setUploading] = useState<BrandLogo | null>(null);
  const [logoProblem, setLogoProblem] = useState<Extract<UploadLogoResult, { ok: false }>["code"] | null>(null);

  /** "Sostituisci": the system's file picker; the picture is stored at once, apart from the draft. */
  const pick = (which: BrandLogo) => {
    target.current = which;
    fileInput.current?.click();
  };
  const upload = (file: File) => {
    const which = target.current;
    setUploading(which);
    setLogoProblem(null);
    start(async () => {
      const form = new FormData();
      form.set("which", which);
      form.set("file", file);
      const r = await uploadLogoAction(form);
      setUploading(null);
      if (!r.ok) return setLogoProblem(r.code);
      setSaved((s) => ({ ...s, [which]: r.brand[which] }));
      setDraft((d) => ({ ...d, [which]: r.brand[which] }));
    });
  };
  const dirty = JSON.stringify(draft) !== JSON.stringify(saved);
  const short = organizationName.split(/\s+/)[0] ?? organizationName;

  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => {
    setDraft((d) => ({ ...d, [k]: v }));
    setDone(false);
    if (problem?.field === k) setProblem(null);
  };

  const save = () =>
    start(async () => {
      for (const field of ["primary", "accent"] as const) {
        if (draft[field] && !whole(draft[field])) return setProblem({ field });
      }
      const r = await saveBrandAction({ ...draft, primary: whole(draft.primary), accent: whole(draft.accent) });
      if (r.ok) {
        const next = toDraft(r.brand);
        setSaved(next);
        setDraft(next);
        setProblem(null);
        setDone(true);
      } else if (r.field === "primary" || r.field === "accent") setProblem({ field: r.field, ratio: r.ratio });
      else setProblem({ field: "general" });
    });

  const colourError = (field: "primary" | "accent") => {
    if (problem?.field !== field) return null;
    return (
      <FieldError match>
        {"ratio" in problem && problem.ratio !== undefined
          ? t("primaryLowContrast", { ratio: problem.ratio.toLocaleString("it-IT") })
          : t("colourInvalid")}
      </FieldError>
    );
  };

  const colourField = (field: "primary" | "accent", layout: "desk" | "phone") => (
    <Field data-invalid={problem?.field === field || undefined}>
      <FieldLabel htmlFor={`${id}-${layout}-${field}`}>{t(field)}</FieldLabel>
      <ColorInput
        id={`${id}-${layout}-${field}`}
        value={draft[field]}
        placeholder={field === "primary" ? PLATFORM.toUpperCase() : "#C98A2E"}
        fallback={field === "primary" ? PLATFORM : undefined}
        pickerLabel={t("pickColour")}
        aria-invalid={problem?.field === field || undefined}
        onValueChange={(v) => set(field, v)}
      />
      {colourError(field) ??
        (layout === "desk" ? <FieldDescription size="hint">{t(`${field}Hint`)}</FieldDescription> : null)}
    </Field>
  );

  const brand = {
    primary: whole(draft.primary) ?? PLATFORM,
    accent: whole(draft.accent),
    font: draft.font,
    radius: draft.radius,
  };

  const logo = (key: "logoLight" | "logoDark" | "icon", variant: "logo" | "logo-inverted" | "mark") => (
    <Item variant="bare" size="sm" key={key}>
      <ItemMedia variant={variant}>
        {variant === "mark" ? short.slice(0, 1).toUpperCase() : short.toUpperCase()}
      </ItemMedia>
      <ItemContent gap={key === "icon" ? 0 : 1}>
        <ItemTitle>{t(key)}</ItemTitle>
        <ItemDescription size="caption">{t(`${key}Hint`)}</ItemDescription>
      </ItemContent>
      <ItemActions>
        <Button
          variant="outline"
          disabled={pending}
          aria-busy={uploading === key || undefined}
          onClick={() => pick(key)}
        >
          <Icon name="upload" />
          {t("replace")}
        </Button>
      </ItemActions>
    </Item>
  );

  const logoNote = logoProblem ? (
    <FieldDescription tone="destructive" role="alert">
      {t(`logoProblem.${logoProblem}`)}
    </FieldDescription>
  ) : null;

  const toggle = (k: "app" | "documents" | "widget" | "hidePlatformName", hint: string, label?: string) => (
    <Field orientation="horizontal" variant="switch" key={k}>
      <FieldContent>
        <FieldLabel htmlFor={`${id}-${k}`} variant="name">
          {label ?? t(k)}
        </FieldLabel>
        <FieldDescription size="hint">{hint}</FieldDescription>
      </FieldContent>
      <Switch id={`${id}-${k}`} checked={draft[k]} onCheckedChange={(c) => set(k, c)} />
    </Field>
  );

  const previewBody = (
    <BrandScope brand={brand}>
      <div className="flex flex-col gap-3.5">
        {view === "app" ? (
          <>
            <BrandPreviewApp
              name={draft.logoLight ? <Logo src={draft.logoLight} alt={organizationName} size="wordmark" /> : short}
              items={t.raw("previewNav") as string[]}
              title={t("previewTitle")}
              action={t("previewAction")}
            />
            <p className="m-0 font-mono text-mono-label text-muted-foreground uppercase">{t("previewMail")}</p>
          </>
        ) : null}
        <BrandPreviewMail
          name={draft.logoLight ? <Logo src={draft.logoLight} alt={organizationName} size="wordmark" /> : short}
          subject={t("previewSubject")}
          action={t("previewOpen")}
          footer={organizationName}
        />
      </div>
    </BrandScope>
  );

  return (
    <div className="flex flex-1 flex-col gap-5 max-md:gap-3.5">
      <input
        ref={fileInput}
        type="file"
        hidden
        accept="image/png,image/svg+xml,image/webp"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) upload(file);
        }}
      />
      <PageHeader
        className="max-md:hidden"
        as="h2"
        size="section"
        title={t("title")}
        status={<Badge variant="neutral">{t("whiteLabel")}</Badge>}
        description={t("description")}
        actions={
          <>
            <Button variant="outline" disabled={pending} onClick={() => setDraft(saved)}>
              {t("reset")}
            </Button>
            <Button disabled={pending} onClick={save}>
              {t("save")}
            </Button>
          </>
        }
      />
      {done ? (
        <Alert variant="success" appearance="soft-tone" live className="max-md:hidden">
          <Icon name="circle-check" />
          <AlertTitle>{t("saved")}</AlertTitle>
        </Alert>
      ) : problem?.field === "general" ? (
        <Alert variant="destructive" appearance="soft-tone" live className="max-md:hidden">
          <Icon name="circle-alert" />
          <AlertTitle>{t("error")}</AlertTitle>
        </Alert>
      ) : (
        <Alert variant="neutral" appearance="soft" className="max-md:hidden">
          <Icon name="info" />
          <AlertTitle>{t("onlyLook")}</AlertTitle>
          <AlertDescription>{t("onlyLookDetail")}</AlertDescription>
        </Alert>
      )}
      <div className="flex items-start gap-5 max-md:hidden">
        <div className="flex min-w-0 flex-1 flex-col gap-4">
          <Card size="board">
            <CardHeader>
              <CardTitle>{t("logo")}</CardTitle>
            </CardHeader>
            <CardContent>
              <BrandScope brand={brand}>
                <div className="flex flex-col gap-3.5">
                  {logo("logoLight", "logo")}
                  {logo("logoDark", "logo-inverted")}
                  {logo("icon", "mark")}
                  {logoNote}
                </div>
              </BrandScope>
            </CardContent>
          </Card>
          <Card size="board">
            <CardHeader>
              <CardTitle>{t("colours")}</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 gap-3.5">
                {colourField("primary", "desk")}
                {colourField("accent", "desk")}
                <Field>
                  <FieldLabel htmlFor={`${id}-font`}>{t("font")}</FieldLabel>
                  <NativeSelect
                    id={`${id}-font`}
                    width="full"
                    value={draft.font}
                    onChange={(e) => set("font", e.target.value as BrandFont)}
                  >
                    {fonts.map((f) => (
                      <NativeSelectOption key={f} value={f}>
                        {t(`fonts.${f}`)}
                      </NativeSelectOption>
                    ))}
                  </NativeSelect>
                  <FieldDescription size="hint">{t("fontHint")}</FieldDescription>
                </Field>
                <Field>
                  <FieldLabel htmlFor={`${id}-radius`}>{t("radius")}</FieldLabel>
                  <NativeSelect
                    id={`${id}-radius`}
                    width="full"
                    value={String(draft.radius)}
                    onChange={(e) => set("radius", Number(e.target.value) as Draft["radius"])}
                  >
                    {radii.map((r) => (
                      <NativeSelectOption key={r} value={String(r)}>
                        {t(`radii.${r}`)}
                      </NativeSelectOption>
                    ))}
                  </NativeSelect>
                </Field>
              </div>
            </CardContent>
          </Card>
          <Card size="board">
            <CardHeader>
              <CardTitle>{t("where")}</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col">
              {toggle("app", t("appHint"))}
              {toggle("documents", t("documentsHint", { name: organizationName }))}
              {toggle("widget", t("widgetHint"))}
              {toggle("hidePlatformName", t("hidePlatformNameHint"), t("hidePlatformName", { product: productName }))}
            </CardContent>
          </Card>
        </div>
        <Card size="board" className="w-93 flex-none">
          <CardHeader>
            <CardTitle>{t("preview")}</CardTitle>
          </CardHeader>
          <CardContent gap="board" className="flex flex-col">
            <SegmentedControl<"app" | "email" | "pdf" | "widget">
              aria-label={t("preview")}
              className="self-start"
              value={view}
              onValueChange={(v) => (v === "app" || v === "email") && setView(v)}
            >
              {(["app", "email", "pdf", "widget"] as const).map((v) => (
                <SegmentedControlItem
                  key={v}
                  value={v}
                  disabled={v === "pdf" || v === "widget"}
                  title={v === "pdf" || v === "widget" ? t("soon") : undefined}
                >
                  {t(`previewViews.${v}`)}
                </SegmentedControlItem>
              ))}
            </SegmentedControl>
            {previewBody}
          </CardContent>
        </Card>
      </div>
      {/* The phone: the light logo, the colours, the typeface and the platform's name, the preview on demand and
          the save at the bottom (board C38 phone). */}
      <div className="flex flex-1 flex-col gap-3.5 md:hidden">
        <Card size="report">
          <CardHeader>
            <CardTitle>{t("logo")}</CardTitle>
          </CardHeader>
          <CardContent>
            <BrandScope brand={brand}>
              <Item variant="bare" size="sm">
                <ItemMedia variant="logo">
                  {draft.logoLight ? <Logo src={draft.logoLight} alt="" /> : short.toUpperCase()}
                </ItemMedia>
                <ItemContent gap={1}>
                  <ItemTitle>{t("logoLightShort")}</ItemTitle>
                  <ItemDescription size="caption">{t("logoShortHint")}</ItemDescription>
                </ItemContent>
                <ItemActions>
                  <Button variant="outline" disabled={pending} onClick={() => pick("logoLight")}>
                    <Icon name="upload" />
                    {t("replace")}
                  </Button>
                </ItemActions>
              </Item>
            </BrandScope>
          </CardContent>
        </Card>
        {colourField("primary", "phone")}
        {colourField("accent", "phone")}
        <Field>
          <FieldLabel htmlFor={`${id}-phone-font`}>{t("font")}</FieldLabel>
          <NativeSelect
            id={`${id}-phone-font`}
            width="full"
            value={draft.font}
            onChange={(e) => set("font", e.target.value as BrandFont)}
          >
            {fonts.map((f) => (
              <NativeSelectOption key={f} value={f}>
                {f === "geist" ? t("fontPlatform") : t(`fonts.${f}`)}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </Field>
        <Field orientation="horizontal" variant="switch">
          <FieldLabel htmlFor={`${id}-phone-hide`} variant="name" className="flex-1">
            {t("hidePlatformName", { product: productName })}
          </FieldLabel>
          <Switch
            id={`${id}-phone-hide`}
            checked={draft.hidePlatformName}
            onCheckedChange={(c) => set("hidePlatformName", c)}
          />
        </Field>
        <div className="flex">
          <Button variant="outline" size="bar" aria-expanded={phonePreview} onClick={() => setPhonePreview((v) => !v)}>
            <Icon name="eye" />
            {t("previewShort")}
          </Button>
        </div>
        {phonePreview ? previewBody : null}
        {problem?.field === "general" ? (
          <Alert variant="destructive" appearance="soft-tone" live>
            <Icon name="circle-alert" />
            <AlertTitle>{t("error")}</AlertTitle>
          </Alert>
        ) : null}
        <div className="sticky bottom-0 -mx-4 mt-auto -mb-4 flex gap-2 border-t border-border bg-background px-4 pt-3 pb-7">
          <Button size="bar" disabled={pending} onClick={save}>
            {done && !dirty ? t("saved") : t("save")}
          </Button>
        </div>
      </div>
    </div>
  );
}
