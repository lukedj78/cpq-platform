"use client";

import { Button } from "@cpq-platform/ui/components/button";
import { Field, FieldLabel } from "@cpq-platform/ui/components/field";
import { NativeSelect, NativeSelectOption } from "@cpq-platform/ui/components/native-select";
import { SegmentedControl, SegmentedControlItem } from "@cpq-platform/ui/components/segmented-control";
import { SiteEyebrow } from "@cpq-platform/ui/components/site-section";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { useRouter } from "@/i18n/navigation";

export const legalDocs = ["privacy", "terms", "cookies"] as const;
export type LegalDoc = (typeof legalDocs)[number];

const tabs = { privacy: "tabPrivacy", terms: "tabTerms", cookies: "tabCookies" } as const;

/** The three documents, one click from each other (board A3). */
export function LegalTabs({ doc }: { doc: LegalDoc }) {
  const t = useTranslations("Legal");
  const router = useRouter();
  return (
    <SegmentedControl
      aria-label={t("tabs")}
      value={doc}
      onValueChange={(next) => router.push(`/legal/${next}`)}
      className="self-start"
    >
      {legalDocs.map((key) => (
        <SegmentedControlItem key={key} value={key}>
          {t(tabs[key])}
        </SegmentedControlItem>
      ))}
    </SegmentedControl>
  );
}

type Section = { id: string; title: string };

/** The section at the top of the window: the last whose heading has gone past the first quarter of it. */
function useSectionInView(sections: readonly Section[]) {
  const [current, setCurrent] = useState(sections[0]?.id);
  useEffect(() => {
    const update = () => {
      const past = sections.filter(({ id }) => {
        const top = document.getElementById(id)?.getBoundingClientRect().top;
        return top !== undefined && top < window.innerHeight / 4;
      });
      setCurrent((past.at(-1) ?? sections[0])?.id);
    };
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, [sections]);
  return current;
}

/** The document's sections, beside it on a computer. */
export function LegalIndex({ sections }: { sections: readonly Section[] }) {
  const t = useTranslations("Legal");
  const current = useSectionInView(sections);
  return (
    <nav
      aria-label={t("index")}
      className="sticky top-8 flex w-60 shrink-0 flex-col items-start gap-2 self-start max-lg:hidden"
    >
      <SiteEyebrow>{t("index")}</SiteEyebrow>
      {sections.map(({ id, title }, i) => (
        <Button
          key={id}
          variant="footer"
          aria-current={id === current ? "location" : undefined}
          render={(props) => <a {...props} href={`#${id}`} />}
        >
          {i + 1}. {title}
        </Button>
      ))}
    </nav>
  );
}

/** The same sections on a phone and a tablet: a menu that goes to the one chosen. */
export function LegalJump({ sections }: { sections: readonly Section[] }) {
  const t = useTranslations("Legal");
  return (
    <Field className="lg:hidden">
      <FieldLabel>{t("jump")}</FieldLabel>
      <NativeSelect
        width="full"
        defaultValue={sections[0]?.id}
        onChange={(e) => window.location.assign(`#${e.target.value}`)}
      >
        {sections.map(({ id, title }, i) => (
          <NativeSelectOption key={id} value={id}>
            {i + 1}. {title}
          </NativeSelectOption>
        ))}
      </NativeSelect>
    </Field>
  );
}
