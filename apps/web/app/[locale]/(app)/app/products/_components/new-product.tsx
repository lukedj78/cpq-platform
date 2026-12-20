"use client";

import { Button } from "@cpq-platform/ui/components/button";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@cpq-platform/ui/components/field";
import { Icon } from "@cpq-platform/ui/components/icon";
import { Input } from "@cpq-platform/ui/components/input";
import { NativeSelect, NativeSelectOption } from "@cpq-platform/ui/components/native-select";
import { ResponsiveDialog } from "@cpq-platform/ui/components/responsive-dialog";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Link, useRouter } from "@/i18n/navigation";
import { toKey } from "@/lib/model/keys";
import { createFromPackAction, createProductAction } from "../actions";

export interface PackOption {
  id: string;
  sector: string;
  key: string;
  label: string;
  attributes: number;
  rules: number;
}

export interface ConfiguratorOption {
  id: string;
  name: string;
  sector: string | null;
}

/**
 * Wireframe D21: a product goes into a configurator, blank or from a template of the configurator's Industry Pack.
 * Without a configurator there is nowhere to put it: the dialog sends to D43 to make one.
 */
export function NewProductButton({
  configurators,
  packs,
  size,
  short = false,
  variant,
  initial,
}: {
  configurators: ConfiguratorOption[];
  packs: PackOption[];
  size?: "bar";
  /** `ghost`: the quiet button beside a configurator's own (D43). */
  variant?: "ghost";
  /** The configurator chosen when the dialog opens (the card it was opened from, D43); else the first. */
  initial?: string;
  /** The phone bar's shorter word ("Nuovo"). */
  short?: boolean;
}) {
  const t = useTranslations("Products");
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [key, setKey] = useState("");
  const [keyTouched, setKeyTouched] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [configuratorId, setConfiguratorId] = useState(initial ?? configurators[0]?.id ?? "");
  const configurator = configurators.find((c) => c.id === configuratorId);
  // A configurator's products start from its own sector's templates; one made from scratch has none.
  const templates = packs.filter((p) => configurator?.sector != null && p.sector === configurator.sector);
  const [packId, setPackId] = useState("");
  const pack = templates.find((p) => p.id === packId);
  // A pack brings its own model id: the key is fixed by the pack.
  const effectiveKey = pack ? pack.key : keyTouched ? key : toKey(name);

  async function create() {
    setPending(true);
    setError(null);
    const r = pack
      ? await createFromPackAction({ configuratorId, packId: pack.id, name })
      : await createProductAction({ configuratorId, name, key: effectiveKey });
    setPending(false);
    if (!r.ok) return setError(r.code === "conflict" ? t("keyTaken") : t("createError"));
    setOpen(false);
    router.push(`/app/products/${r.data.id}`);
  }

  return (
    <>
      <Button size={size} variant={variant} onClick={() => setOpen(true)}>
        <Icon name="plus" />
        {short ? t("newShort") : t("new")}
      </Button>
      <ResponsiveDialog open={open} onOpenChange={setOpen} title={t("newTitle")} description={t("newDescription")}>
        <form
          className="pb-4"
          onSubmit={(e) => {
            e.preventDefault();
            void create();
          }}
        >
          {configurators.length === 0 ? (
            <FieldGroup>
              <FieldDescription>{t("noConfigurator")}</FieldDescription>
              <Button render={<Link href="/app/configurators" />}>
                <Icon name="dashboard-square" />
                {t("toConfigurators")}
              </Button>
            </FieldGroup>
          ) : (
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="product-configurator">{t("configurator")}</FieldLabel>
                <NativeSelect
                  width="full"
                  id="product-configurator"
                  value={configuratorId}
                  onChange={(e) => {
                    setConfiguratorId(e.target.value);
                    setPackId("");
                  }}
                >
                  {configurators.map((c) => (
                    <NativeSelectOption key={c.id} value={c.id}>
                      {c.name}
                    </NativeSelectOption>
                  ))}
                </NativeSelect>
              </Field>
              <Field>
                <FieldLabel htmlFor="product-start">{t("startFrom")}</FieldLabel>
                <NativeSelect
                  width="full"
                  id="product-start"
                  value={packId}
                  onChange={(e) => {
                    const next = templates.find((p) => p.id === e.target.value);
                    setPackId(e.target.value);
                    if (next && !name.trim()) setName(next.label);
                  }}
                >
                  <NativeSelectOption value="">{t("blank")}</NativeSelectOption>
                  {templates.map((p) => (
                    <NativeSelectOption key={p.id} value={p.id}>
                      {t("packOption", { label: p.label, sector: p.sector })}
                    </NativeSelectOption>
                  ))}
                </NativeSelect>
                <FieldDescription>
                  {pack ? t("packHelp", { attributes: pack.attributes, rules: pack.rules }) : t("blankHelp")}
                </FieldDescription>
              </Field>
              <Field>
                <FieldLabel htmlFor="product-name">{t("name")}</FieldLabel>
                <Input
                  id="product-name"
                  required
                  maxLength={80}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={t("namePlaceholder")}
                />
              </Field>
              <Field data-invalid={error ? true : undefined}>
                <FieldLabel htmlFor="product-key">{t("key")}</FieldLabel>
                <Input
                  id="product-key"
                  required
                  pattern="[a-z][a-z0-9_]*"
                  readOnly={Boolean(pack)}
                  value={effectiveKey}
                  onChange={(e) => {
                    setKeyTouched(true);
                    setKey(e.target.value);
                  }}
                  aria-invalid={error ? true : undefined}
                />
                <FieldDescription>{t("keyHelp")}</FieldDescription>
                {error ? <FieldError>{error}</FieldError> : null}
              </Field>
              <Button type="submit" disabled={pending || !name.trim() || !effectiveKey}>
                {pending ? t("creating") : t("create")}
              </Button>
            </FieldGroup>
          )}
        </form>
      </ResponsiveDialog>
    </>
  );
}
