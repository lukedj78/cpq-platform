"use client";

import { CodeBlock, CodeBlockContent, CodeBlockLine } from "@cpq-platform/ui/components/code-block";
import { DescriptionItem, DescriptionList } from "@cpq-platform/ui/components/description-list";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@cpq-platform/ui/components/sheet";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";

/** Board C29: one entry of the register, beside the list (a drawer from the bottom on a phone). */
export function AuditEvent({
  rows,
  change,
  closeHref,
}: {
  /** [term, value, monospace] */
  rows: [string, string, boolean][];
  change: string | null;
  closeHref: string;
}) {
  const t = useTranslations("Audit");
  const router = useRouter();
  return (
    <Sheet open phoneSide="bottom" onOpenChange={(open) => !open && router.replace(closeHref, { scroll: false })}>
      <SheetContent closeLabel={t("close")}>
        <SheetHeader>
          <SheetTitle>{t("event")}</SheetTitle>
        </SheetHeader>
        <DescriptionList>
          {rows.map(([term, value, mono]) => (
            <DescriptionItem key={term} term={term} mono={mono}>
              {value}
            </DescriptionItem>
          ))}
        </DescriptionList>
        {change ? (
          <section className="flex flex-col gap-3" aria-labelledby="audit-change">
            <h3 id="audit-change" className="font-label">
              {t("change")}
            </h3>
            <CodeBlock variant="soft" size="sm" tone="status">
              <CodeBlockContent wrap>
                <CodeBlockLine
                  variant={change.startsWith("+") ? "added" : change.startsWith("−") ? "removed" : "default"}
                >
                  {change}
                </CodeBlockLine>
              </CodeBlockContent>
            </CodeBlock>
          </section>
        ) : null}
        <p className="text-caption text-muted-foreground">{t("appendOnly")}</p>
      </SheetContent>
    </Sheet>
  );
}
