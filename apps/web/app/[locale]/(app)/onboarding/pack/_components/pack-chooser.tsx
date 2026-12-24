"use client";

import { Button } from "@cpq-platform/ui/components/button";
import { FieldError } from "@cpq-platform/ui/components/field";
import { Icon } from "@cpq-platform/ui/components/icon";
import { Label } from "@cpq-platform/ui/components/label";
import { RadioGroup, RadioGroupItem } from "@cpq-platform/ui/components/radio-group";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { useRouter } from "@/i18n/navigation";
import { choosePackAction } from "../actions";

type Sector = { id: string; name: string; templates: number; tables: number; rules: number };

/** "No pack": start from scratch. Pack ids are kebab-case, so this one cannot clash. */
const NONE = "_none";

/** The steps of a new company, the same on every screen (boards B5, B11): company, sector, first product, team. The ones before `current` are done. */
export function SetupSteps({ current }: { current: number }) {
  const t = useTranslations("Onboarding.pack.steps");
  const steps = [t("company"), t("sector"), t("product"), t("team")];
  return (
    <ol className="flex gap-2 text-label sm:-my-px">
      {steps.map((label, i) => (
        <li
          key={label}
          aria-current={i === current ? "step" : undefined}
          // On a phone a long name takes two lines, and the last step sits at the row's end, as on the board.
          className={
            i <= current
              ? "flex items-center gap-1.5 text-foreground max-sm:last:ml-auto"
              : "flex items-center gap-1.5 text-muted-foreground max-sm:last:ml-auto"
          }
        >
          <span
            className={
              i <= current
                ? "flex size-5.5 flex-none items-center justify-center rounded-full bg-primary font-mono text-mono-label text-primary-foreground"
                : "flex size-6 flex-none items-center justify-center rounded-full border border-border-strong font-mono text-mono-label"
            }
          >
            {i < current ? <Icon name="check" size={11} aria-label={t("done")} /> : i + 1}
          </span>
          <span className="max-sm:max-w-18">{label}</span>
        </li>
      ))}
    </ol>
  );
}

export function PackChooser({ sectors }: { sectors: Sector[] }) {
  const t = useTranslations("Onboarding.pack");
  const router = useRouter();
  const [choice, setChoice] = useState(sectors[0]?.id ?? NONE);
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);

  async function save() {
    setPending(true);
    setFailed(false);
    const r = await choosePackAction(choice === NONE ? null : choice);
    if (!r.ok) {
      setPending(false);
      return setFailed(true);
    }
    // Board B8 comes next, then the configurator the pack made or, without a pack, the home page.
    const next = choice === NONE ? "/app" : "/app/configurators";
    router.replace({ pathname: "/onboarding/passkey", query: { next } });
    router.refresh();
  }

  const options = [
    ...sectors.map((s) => ({
      id: s.id,
      icon: "package" as const,
      title: s.name,
      caption: t("brings", { templates: s.templates, tables: s.tables, rules: s.rules }),
    })),
    { id: NONE, icon: "plus" as const, title: t("none"), caption: t("noneCaption") },
  ];

  return (
    <form action={save} className="flex flex-col gap-4.5">
      <RadioGroup<string> gap={18} value={choice} onValueChange={(v) => v && setChoice(v)} aria-label={t("title")}>
        {options.map((o) => (
          <Label key={o.id} variant="option">
            <span className="flex items-center gap-3">
              <Icon name={o.icon} size={20} tone="brand" />
              <span className="flex flex-1 flex-col">
                <span className="font-medium">{o.title}</span>
                <span className="text-label text-muted-foreground">{o.caption}</span>
              </span>
              <RadioGroupItem variant="check" value={o.id} />
            </span>
          </Label>
        ))}
      </RadioGroup>
      <Button type="submit" size="lg" disabled={pending}>
        {pending ? t("saving") : t("continue")}
      </Button>
      {failed ? <FieldError>{t("error")}</FieldError> : null}
    </form>
  );
}
