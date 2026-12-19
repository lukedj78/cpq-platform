"use client";

import { authClient } from "@cpq-platform/auth/client";
import { Alert, AlertDescription } from "@cpq-platform/ui/components/alert";
import { Button } from "@cpq-platform/ui/components/button";
import { Field, FieldGroup, FieldLabel, FieldSeparator } from "@cpq-platform/ui/components/field";
import { Input } from "@cpq-platform/ui/components/input";
import { Item, ItemActions, ItemContent, ItemTitle } from "@cpq-platform/ui/components/item";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { useRouter } from "@/i18n/navigation";

/** URL-safe slug from a company name; a short random suffix keeps it unique across tenants. */
function slugOf(name: string) {
  const base = name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40);
  return `${base || "org"}-${crypto.randomUUID().slice(0, 6)}`;
}

export function CreateOrganizationForm({ separated }: { separated: boolean }) {
  const t = useTranslations("Onboarding");
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(false);

  async function create(formData: FormData) {
    const name = String(formData.get("name") ?? "").trim();
    if (!name) return;
    setPending(true);
    setError(false);
    const { data, error } = await authClient.organization.create({ name, slug: slugOf(name) });
    if (error || !data) {
      setPending(false);
      return setError(true);
    }
    await authClient.organization.setActive({ organizationId: data.id });
    router.replace("/app");
    router.refresh();
  }

  return (
    <form action={create}>
      <FieldGroup>
        {separated ? <FieldSeparator>{t("or")}</FieldSeparator> : null}
        <Field>
          <FieldLabel htmlFor="name">{t("name")}</FieldLabel>
          <Input id="name" name="name" required maxLength={80} placeholder={t("namePlaceholder")} />
        </Field>
        <Button type="submit" disabled={pending}>
          {pending ? t("creating") : t("create")}
        </Button>
        {error ? (
          <Alert variant="destructive">
            <AlertDescription>{t("error")}</AlertDescription>
          </Alert>
        ) : null}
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
