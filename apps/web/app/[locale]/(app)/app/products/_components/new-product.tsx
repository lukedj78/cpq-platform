"use client";

import { Button } from "@cpq-platform/ui/components/button";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@cpq-platform/ui/components/field";
import { Input } from "@cpq-platform/ui/components/input";
import { ResponsiveDialog } from "@cpq-platform/ui/components/responsive-dialog";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { useRouter } from "@/i18n/navigation";
import { toKey } from "@/lib/model/keys";
import { createProductAction } from "../actions";

export function NewProductButton() {
  const t = useTranslations("Products");
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [key, setKey] = useState("");
  const [keyTouched, setKeyTouched] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const effectiveKey = keyTouched ? key : toKey(name);

  async function create() {
    setPending(true);
    setError(null);
    const r = await createProductAction({ name, key: effectiveKey });
    setPending(false);
    if (!r.ok) return setError(r.code === "conflict" ? t("keyTaken") : t("createError"));
    setOpen(false);
    router.push(`/app/products/${r.data.id}`);
  }

  return (
    <>
      <Button onClick={() => setOpen(true)}>{t("new")}</Button>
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
