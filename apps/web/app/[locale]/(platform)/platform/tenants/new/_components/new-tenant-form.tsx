"use client";

import type { TenantRow } from "@cpq-platform/services";
import { Badge } from "@cpq-platform/ui/components/badge";
import { Button } from "@cpq-platform/ui/components/button";
import { Card, CardContent } from "@cpq-platform/ui/components/card";
import { Field, FieldContent, FieldDescription, FieldError, FieldLabel } from "@cpq-platform/ui/components/field";
import { Icon } from "@cpq-platform/ui/components/icon";
import { Input } from "@cpq-platform/ui/components/input";
import { NativeSelect, NativeSelectOption } from "@cpq-platform/ui/components/native-select";
import { Switch } from "@cpq-platform/ui/components/switch";
import { useLocale, useTranslations } from "next-intl";
import { useId, useState, useTransition } from "react";
import { Link, useRouter } from "@/i18n/navigation";
import { createTenantAction } from "../actions";

/** URL-safe address from a company name ("Serramenti Ferri S.r.l." → "serramenti-ferri-s-r-l"). */
function slugOf(name: string) {
  return name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40);
}

const plans: TenantRow["plan"][] = ["starter", "professional", "enterprise"];
type FormField = "name" | "slug" | "ownerEmail" | "plan" | "packId";

/** Board P3: a new organization for a customer, and the invitation for its owner. */
export function NewTenantForm({
  packs,
  capabilities,
  initial,
}: {
  packs: { id: string; label: string }[];
  /** The functions a new tenant starts with (the defaults), for the chips. */
  capabilities: { name: string; on: boolean }[];
  /** Board P25's choices, when the platform made them: plan, proposed pack, whether a trial. */
  initial?: { plan: TenantRow["plan"]; packId: string | null; trial: boolean };
}) {
  const t = useTranslations("PlatformNewTenant");
  const names = useTranslations("PlatformTenants.plans");
  const locale = useLocale();
  const router = useRouter();
  const id = useId();
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [ownerEmail, setOwnerEmail] = useState("");
  const [plan, setPlan] = useState<TenantRow["plan"]>(initial?.plan ?? "professional");
  const [packId, setPackId] = useState(initial ? (initial.packId ?? "") : (packs[0]?.id ?? ""));
  const [trial, setTrial] = useState(initial?.trial ?? true);
  const [error, setError] = useState<{ field?: FormField; code: string } | null>(null);
  const [pending, start] = useTransition();
  const address = slugTouched ? slug : slugOf(name);
  const invalid = (f: FormField) => (error?.field === f ? true : undefined);

  const submit = () =>
    start(async () => {
      setError(null);
      const r = await createTenantAction(
        { name, slug: address, ownerEmail, plan, packId: packId || null, trial },
        locale,
      );
      if (!r.ok) return setError({ field: r.field as FormField | undefined, code: r.code });
      router.push(`/platform/tenants/${r.id}`);
    });

  const message = (f: FormField) =>
    error?.field === f ? <FieldError>{t(`errors.${error.code === "conflict" ? "taken" : f}`)}</FieldError> : null;

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <Card size="board" phone="bare" className="max-w-227.5">
        <CardContent>
          <div className="grid grid-cols-2 gap-x-4 gap-y-4.5 max-md:grid-cols-1 max-md:gap-y-4">
            <Field data-invalid={invalid("name")}>
              <FieldLabel htmlFor={`${id}-name`}>{t("name")}</FieldLabel>
              <Input
                id={`${id}-name`}
                required
                maxLength={120}
                value={name}
                aria-invalid={invalid("name")}
                onChange={(e) => setName(e.target.value)}
              />
              {message("name")}
            </Field>
            <Field data-invalid={invalid("slug")} className="max-md:hidden">
              <FieldLabel htmlFor={`${id}-slug`}>{t("address")}</FieldLabel>
              <Input
                id={`${id}-slug`}
                required
                value={address}
                aria-invalid={invalid("slug")}
                onChange={(e) => {
                  setSlugTouched(true);
                  setSlug(e.target.value);
                }}
              />
              {message("slug")}
            </Field>
            <Field data-invalid={invalid("ownerEmail")}>
              <FieldLabel htmlFor={`${id}-email`}>{t("ownerEmail")}</FieldLabel>
              <Input
                id={`${id}-email`}
                type="email"
                required
                value={ownerEmail}
                aria-invalid={invalid("ownerEmail")}
                onChange={(e) => setOwnerEmail(e.target.value)}
              />
              {message("ownerEmail") ?? (
                <FieldDescription size="hint" className="max-md:hidden">
                  {t("ownerEmailHint")}
                </FieldDescription>
              )}
            </Field>
            <Field>
              <FieldLabel htmlFor={`${id}-plan`}>{t("plan")}</FieldLabel>
              <NativeSelect
                id={`${id}-plan`}
                width="full"
                value={plan}
                onChange={(e) => setPlan(e.target.value as TenantRow["plan"])}
              >
                {plans.map((p) => (
                  <NativeSelectOption key={p} value={p}>
                    {names(p)}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            </Field>
            <Field data-invalid={invalid("packId")}>
              <FieldLabel htmlFor={`${id}-pack`}>{t("pack")}</FieldLabel>
              <NativeSelect id={`${id}-pack`} width="full" value={packId} onChange={(e) => setPackId(e.target.value)}>
                {packs.map((p) => (
                  <NativeSelectOption key={p.id} value={p.id}>
                    {p.label}
                  </NativeSelectOption>
                ))}
                <NativeSelectOption value="">{t("noPack")}</NativeSelectOption>
              </NativeSelect>
              {message("packId")}
            </Field>
            <Field className="max-md:hidden">
              <FieldLabel htmlFor={`${id}-region`}>{t("region")}</FieldLabel>
              <NativeSelect id={`${id}-region`} width="full" defaultValue="eu-central">
                <NativeSelectOption value="eu-central">{t("regionEu")}</NativeSelectOption>
              </NativeSelect>
            </Field>
            <Field className="col-span-2 max-md:hidden">
              <FieldLabel>{t("capabilities")}</FieldLabel>
              <span className="flex flex-wrap gap-2">
                {capabilities.map((c) => (
                  <Badge key={c.name} variant={c.on ? "info" : "neutral"}>
                    {c.on ? <Icon name="check" /> : null}
                    {c.name}
                  </Badge>
                ))}
              </span>
              <FieldDescription size="hint">{t("capabilitiesHint")}</FieldDescription>
            </Field>
            <Field orientation="horizontal" variant="item" className="col-span-2 max-md:col-span-1">
              <FieldContent>
                <FieldLabel htmlFor={`${id}-trial`}>
                  <span className="max-md:hidden">{t("trial")}</span>
                  <span className="md:hidden">{t("trialShort")}</span>
                </FieldLabel>
              </FieldContent>
              <Switch id={`${id}-trial`} checked={trial} onCheckedChange={setTrial} />
            </Field>
            {error && !error.field ? <FieldError className="col-span-2">{t("errors.other")}</FieldError> : null}
            <div className="col-span-2 flex justify-end gap-2 max-md:hidden">
              <Button variant="outline" render={<Link href="/platform/tenants" />}>
                {t("cancel")}
              </Button>
              <Button type="submit" disabled={pending}>
                <Icon name="send" />
                {t("create")}
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
      <div className="fixed inset-x-0 bottom-0 border-t bg-background p-4 md:hidden">
        <Button type="submit" size="lg" className="w-full" disabled={pending}>
          {t("createShort")}
        </Button>
      </div>
    </form>
  );
}
