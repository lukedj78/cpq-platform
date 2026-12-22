"use client";

import { Button } from "@cpq-platform/ui/components/button";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@cpq-platform/ui/components/field";
import { Icon, type IconName } from "@cpq-platform/ui/components/icon";
import { Input } from "@cpq-platform/ui/components/input";
import { Label } from "@cpq-platform/ui/components/label";
import { RadioGroup, RadioGroupItem } from "@cpq-platform/ui/components/radio-group";
import { ResponsiveDialog } from "@cpq-platform/ui/components/responsive-dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@cpq-platform/ui/components/select";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Link, useRouter } from "@/i18n/navigation";
import { toKey } from "@/lib/model/keys";
import { createFromPackAction, createProductAction } from "../actions";

export interface PackOption {
  id: string;
  sector: string;
  packName: string;
  key: string;
  /** The first code still free from this template (finestra, else finestra_2…). */
  freeKey: string;
  label: string;
  modules: number;
  attributes: number;
  rules: number;
}

export interface ConfiguratorOption {
  id: string;
  name: string;
  sector: string | null;
}

/** The four ways to start (board D21). eve and copying aren't built yet: they stay in place, off. */
type Start = "pack" | "eve" | "copy" | "blank";
const starts: { key: Start; icon: IconName; built: boolean }[] = [
  { key: "pack", icon: "package", built: true },
  { key: "eve", icon: "sparkles", built: false },
  { key: "copy", icon: "copy", built: false },
  { key: "blank", icon: "plus", built: true },
];

const FORM = "new-product-form";

/**
 * Wireframe D21: how the product starts on the left (a template of the configurator's Industry Pack, eve, a copy, or
 * blank), its configurator, name and code on the right, and the pack's templates when it starts from one. Without a
 * configurator there is nowhere to put it: the dialog sends to D43 to make one.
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
  const [chosenStart, setStart] = useState<Start>("pack");
  const start: Start = chosenStart === "pack" && templates.length === 0 ? "blank" : chosenStart;
  const [packId, setPackId] = useState("");
  const pack = start === "pack" ? (templates.find((p) => p.id === packId) ?? templates[0]) : undefined;
  // From a template the code is the template's, or carries it before a "_" (finestra_2): the first free one is offered.
  const effectiveKey = keyTouched ? key : pack ? pack.freeKey : toKey(name);
  // From a template, the name may stay the template's own (its placeholder).
  const effectiveName = name.trim() || pack?.label || "";

  async function create() {
    // The engine's codes: a lowercase letter, then lowercase letters, digits and "_". Said in words, with the code
    // it could be, rather than the browser's own «match the requested format».
    if (!/^[a-z][a-z0-9_]*$/.test(effectiveKey))
      return setError(t("keyFormat", { example: toKey(effectiveKey) || "pergola_2" }));
    setPending(true);
    setError(null);
    const r = pack
      ? await createFromPackAction({ configuratorId, packId: pack.id, name: effectiveName, key: effectiveKey })
      : await createProductAction({ configuratorId, name: effectiveName, key: effectiveKey });
    setPending(false);
    if (!r.ok)
      return setError(
        r.code === "conflict"
          ? t("keyTaken")
          : pack && r.code === "invalid"
            ? t("keyOfTemplate", { key: pack.key })
            : t("createError"),
      );
    setOpen(false);
    router.push(`/app/products/${r.data.id}`);
  }

  const startText = (s: Start) =>
    s === "pack"
      ? templates.length > 0
        ? t("start.packText", { pack: templates[0]?.packName ?? "", count: templates.length })
        : t("start.packNone")
      : t(`start.${s}Text`);

  const ready = configurators.length > 0;
  return (
    <>
      <Button size={size} variant={variant} onClick={() => setOpen(true)}>
        <Icon name="plus" />
        {short ? t("newShort") : t("new")}
      </Button>
      <ResponsiveDialog
        open={open}
        onOpenChange={setOpen}
        size={ready ? "wide" : "form"}
        title={t("newTitle")}
        footer={
          ready ? (
            <>
              <Button variant="outline" onClick={() => setOpen(false)}>
                {t("cancel")}
              </Button>
              <Button type="submit" form={FORM} disabled={pending || !effectiveName || !effectiveKey}>
                {pending ? t("creating") : t("create")}
              </Button>
            </>
          ) : undefined
        }
      >
        {!ready ? (
          <FieldGroup className="mb-4">
            <FieldDescription>{t("noConfigurator")}</FieldDescription>
            <Button render={<Link href="/app/configurators" />}>
              <Icon name="dashboard-square" />
              {t("toConfigurators")}
            </Button>
          </FieldGroup>
        ) : (
          <form
            id={FORM}
            className="grid gap-5 md:grid-cols-2"
            onSubmit={(e) => {
              e.preventDefault();
              void create();
            }}
          >
            <RadioGroup<Start>
              aria-label={t("startFrom")}
              gap={10}
              value={start}
              onValueChange={(value) => {
                if (!value) return;
                setStart(value);
                setKeyTouched(false);
              }}
            >
              {starts.map((s) => {
                const off = !s.built || (s.key === "pack" && templates.length === 0);
                return (
                  <Label key={s.key} variant="option" title={s.built ? undefined : t("soon")}>
                    <RadioGroupItem variant="hidden" value={s.key} disabled={off} />
                    <span className="flex items-start gap-3.5">
                      <Icon name={s.icon} />
                      <span className="grid gap-0.5">
                        <span className="font-label">{t(`start.${s.key}`)}</span>
                        <small className="text-caption text-muted-foreground">
                          {s.built ? startText(s.key) : `${startText(s.key)} ${t("soon")}.`}
                        </small>
                      </span>
                    </span>
                  </Label>
                );
              })}
            </RadioGroup>

            <FieldGroup gap={12}>
              <Field>
                <FieldLabel htmlFor="product-configurator">{t("configurator")}</FieldLabel>
                <Select
                  items={configurators.map((c) => ({ value: c.id, label: c.name }))}
                  value={configuratorId}
                  onValueChange={(value) => {
                    if (!value) return;
                    setConfiguratorId(value);
                    setPackId("");
                    setKeyTouched(false);
                  }}
                >
                  <SelectTrigger id="product-configurator" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {configurators.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field>
                <FieldLabel htmlFor="product-name">{t("name")}</FieldLabel>
                <Input
                  id="product-name"
                  required={!pack}
                  maxLength={80}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={pack ? pack.label : t("namePlaceholder")}
                />
              </Field>
              <Field data-invalid={error ? true : undefined}>
                <FieldLabel htmlFor="product-key">{t("key")}</FieldLabel>
                <Input
                  id="product-key"
                  required
                  value={effectiveKey}
                  onChange={(e) => {
                    setKeyTouched(true);
                    setKey(e.target.value);
                  }}
                  aria-invalid={error ? true : undefined}
                />
                <FieldDescription size="hint">{pack ? t("keyFromPack") : t("keyHelp")}</FieldDescription>
                {error ? <FieldError>{error}</FieldError> : null}
              </Field>
              {pack ? (
                <Field>
                  <FieldLabel id="product-template">{t("template")}</FieldLabel>
                  <RadioGroup
                    aria-labelledby="product-template"
                    gap={0}
                    value={pack.id}
                    onValueChange={(value) => {
                      const next = templates.find((p) => p.id === value);
                      if (!next) return;
                      setPackId(next.id);
                      setKeyTouched(false);
                    }}
                  >
                    {templates.map((p) => (
                      <Label key={p.id} variant="line" weight="regular">
                        <RadioGroupItem value={p.id} />
                        <span className="flex-1">{p.label}</span>
                        <span className="font-mono text-caption text-muted-foreground">
                          {t("templateCounts", { modules: p.modules, rules: p.rules })}
                        </span>
                      </Label>
                    ))}
                  </RadioGroup>
                </Field>
              ) : null}
            </FieldGroup>
          </form>
        )}
      </ResponsiveDialog>
    </>
  );
}
