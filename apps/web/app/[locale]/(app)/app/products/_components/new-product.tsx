"use client";

import { Button } from "@cpq-platform/ui/components/button";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@cpq-platform/ui/components/field";
import { Icon } from "@cpq-platform/ui/components/icon";
import { Input } from "@cpq-platform/ui/components/input";
import { NativeSelect, NativeSelectOption } from "@cpq-platform/ui/components/native-select";
import { ResponsiveDialog } from "@cpq-platform/ui/components/responsive-dialog";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { useRouter } from "@/i18n/navigation";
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

/** Wireframe D21: a blank product, or one that starts from an Industry Pack. */
export function NewProductButton({
  packs,
  size,
  short = false,
}: {
  packs: PackOption[];
  size?: "bar";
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
  const [packId, setPackId] = useState("");
  const pack = packs.find((p) => p.id === packId);
  // A pack brings its own model id: the key is fixed by the pack.
  const effectiveKey = pack ? pack.key : keyTouched ? key : toKey(name);

  async function create() {
    setPending(true);
    setError(null);
    const r = pack
      ? await createFromPackAction({ packId: pack.id, name })
      : await createProductAction({ name, key: effectiveKey });
    setPending(false);
    if (!r.ok) return setError(r.code === "conflict" ? t("keyTaken") : t("createError"));
    setOpen(false);
    router.push(`/app/products/${r.data.id}`);
  }

  return (
    <>
      <Button size={size} onClick={() => setOpen(true)}>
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
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="product-start">{t("startFrom")}</FieldLabel>
              <NativeSelect
                id="product-start"
                value={packId}
                onChange={(e) => {
                  const next = packs.find((p) => p.id === e.target.value);
                  setPackId(e.target.value);
                  if (next && !name.trim()) setName(next.label);
                }}
              >
                <NativeSelectOption value="">{t("blank")}</NativeSelectOption>
                {packs.map((p) => (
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
        </form>
      </ResponsiveDialog>
    </>
  );
}
