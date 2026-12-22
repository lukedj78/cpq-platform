"use client";

import { authClient } from "@cpq-platform/auth/client";
import { Badge } from "@cpq-platform/ui/components/badge";
import { Button } from "@cpq-platform/ui/components/button";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@cpq-platform/ui/components/field";
import { Icon } from "@cpq-platform/ui/components/icon";
import { Input } from "@cpq-platform/ui/components/input";
import { Item, ItemActions, ItemContent, ItemMedia, ItemTitle } from "@cpq-platform/ui/components/item";
import { NativeSelect, NativeSelectOption } from "@cpq-platform/ui/components/native-select";
import { Separator } from "@cpq-platform/ui/components/separator";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { useRouter } from "@/i18n/navigation";
import { submitting } from "@/lib/form";

/** URL-safe address from a company name ("Aurora Tende e Pergole" → "aurora-tende-e-pergole"). */
function slugOf(name: string) {
  return name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40);
}

const COUNTRIES = ["IT", "DE", "FR", "ES", "AT", "CH"] as const;
const CURRENCIES = ["EUR", "CHF"] as const;

/** B5 stepper: this screen is step 1; Team and first product follow in the app. */
export function OnboardingSteps() {
  const t = useTranslations("Onboarding");
  const steps = [t("stepOrganization"), t("stepTeam"), t("stepProduct")];
  return (
    <ol className="flex items-center gap-2 text-label sm:-my-px">
      {steps.map((label, i) => (
        <li key={label} className="flex flex-auto items-center gap-2 last:flex-none">
          <span className="flex items-center gap-1.5">
            <span
              className={
                i === 0
                  ? "flex size-5.5 flex-none items-center justify-center rounded-full bg-primary font-mono text-mono-label text-primary-foreground"
                  : "flex size-6 flex-none items-center justify-center rounded-full border border-border-strong font-mono text-mono-label text-muted-foreground"
              }
            >
              {i + 1}
            </span>
            <span className={i === 0 ? "text-foreground" : "text-muted-foreground"}>{label}</span>
          </span>
          {i < steps.length - 1 ? <Separator className="flex-1" /> : null}
        </li>
      ))}
    </ol>
  );
}

export function CreateOrganizationForm({
  host,
}: {
  /** Where the app answers, for the address shown. */ host: string;
}) {
  const t = useTranslations("Onboarding");
  const router = useRouter();
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<"taken" | "other" | null>(null);
  const address = slugTouched ? slug : slugOf(name);

  async function create(formData: FormData) {
    if (!name.trim() || !address) return;
    setPending(true);
    setError(null);
    const { data, error } = await authClient.organization.create({
      name: name.trim(),
      slug: address,
      metadata: { country: String(formData.get("country")), currency: String(formData.get("currency")) },
    });
    if (error || !data) {
      setPending(false);
      return setError(error?.code?.startsWith("ORGANIZATION_") && error.code.includes("ALREADY") ? "taken" : "other");
    }
    await authClient.organization.setActive({ organizationId: data.id });
    // Next, board B11: the Industry Pack its first configurator starts from.
    router.replace("/onboarding/pack");
    router.refresh();
  }

  return (
    <form onSubmit={submitting(create)}>
      <FieldGroup gap={18}>
        <Field>
          <FieldLabel htmlFor="name">{t("name")}</FieldLabel>
          <Input
            id="name"
            name="name"
            required
            maxLength={80}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={t("namePlaceholder")}
          />
        </Field>
        <Field data-invalid={error === "taken" ? true : undefined}>
          <FieldLabel htmlFor="slug">{t("address")}</FieldLabel>
          <Input
            id="slug"
            name="slug"
            required
            pattern="[a-z0-9]+(-[a-z0-9]+)*"
            value={address}
            onChange={(e) => {
              setSlugTouched(true);
              setSlug(e.target.value);
            }}
            aria-invalid={error === "taken" ? true : undefined}
          />
          {error === "taken" ? (
            <FieldError>{t("addressTaken")}</FieldError>
          ) : (
            <FieldDescription size="hint">
              {t.rich("addressHelp", {
                host,
                address: address || "…",
                b: (chunks) => <strong className="font-medium text-foreground">{chunks}</strong>,
              })}
            </FieldDescription>
          )}
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field>
            <FieldLabel htmlFor="country">{t("country")}</FieldLabel>
            <NativeSelect id="country" name="country" defaultValue="IT" className="w-full">
              {COUNTRIES.map((c) => (
                <NativeSelectOption key={c} value={c}>
                  {t(`countries.${c}`)}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </Field>
          <Field>
            <FieldLabel htmlFor="currency">{t("currency")}</FieldLabel>
            <NativeSelect id="currency" name="currency" defaultValue="EUR" className="w-full">
              {CURRENCIES.map((c) => (
                <NativeSelectOption key={c} value={c}>
                  {t(`currencies.${c}`)}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </Field>
        </div>
        {/* The board's note at the label's size. */}
        <div className="text-label">
          <Item variant="card" size="entry">
            <ItemMedia>
              <Icon name="globe" />
            </ItemMedia>
            <ItemContent>
              <span>{t("euData")}</span>
            </ItemContent>
            <ItemActions>
              <Badge variant="neutral">{t("eu")}</Badge>
            </ItemActions>
          </Item>
        </div>
        <Button type="submit" size="lg" disabled={pending}>
          {pending ? t("creating") : t("create")}
        </Button>
        {error === "other" ? <FieldError>{t("error")}</FieldError> : null}
      </FieldGroup>
    </form>
  );
}

export function OrganizationChooser({ organizations }: { organizations: { id: string; name: string }[] }) {
  const t = useTranslations("Onboarding");
  const router = useRouter();
  return (
    <div className="flex flex-col gap-2">
      {organizations.map((o) => (
        <Item key={o.id} variant="outline">
          <ItemContent>
            <ItemTitle>{o.name}</ItemTitle>
          </ItemContent>
          <ItemActions>
            <Button
              size="sm"
              variant="outline"
              onClick={async () => {
                await authClient.organization.setActive({ organizationId: o.id });
                router.replace("/app");
                router.refresh();
              }}
            >
              {t("choose")}
            </Button>
          </ItemActions>
        </Item>
      ))}
    </div>
  );
}
