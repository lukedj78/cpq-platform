"use client";

import { CodeBlock, CodeBlockContent, CodeBlockLine } from "@cpq-platform/ui/components/code-block";
import { DescriptionItem, DescriptionList } from "@cpq-platform/ui/components/description-list";
import { Sheet, SheetBody, SheetContent, SheetHeader, SheetTitle } from "@cpq-platform/ui/components/sheet";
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
  change: { op: "added" | "removed" | "changed"; text: string } | null;
  closeHref: string;
}) {
  const t = useTranslations("Audit");
  const router = useRouter();
  return (
    <Sheet open phoneSide="bottom" onOpenChange={(open) => !open && router.replace(closeHref, { scroll: false })}>
      <SheetContent layout="record" closeLabel={t("close")}>
        <SheetHeader>
          <SheetTitle size="record">{t("event")}</SheetTitle>
        </SheetHeader>
        <SheetBody>
          <DescriptionList>
            {rows.map(([term, value, mono]) => (
              <DescriptionItem key={term} term={term} mono={mono}>
                {value}
              </DescriptionItem>
            ))}
          </DescriptionList>
          {change ? (
            <section className="flex flex-col gap-4 max-md:gap-3.5" aria-labelledby="audit-change">
              <h3 id="audit-change" className="text-label font-label">
                {t("change")}
              </h3>
              <CodeBlock variant="muted" size="sm" tone="text">
                <CodeBlockContent wrap>
                  <CodeBlockLine variant={change.op === "changed" ? "default" : change.op}>
                    {`${change.op === "added" ? "+" : change.op === "removed" ? "−" : "~"} ${change.text}`}
                  </CodeBlockLine>
                </CodeBlockContent>
              </CodeBlock>
            </section>
          ) : null}
          <p className="text-caption text-muted-foreground">{t("appendOnly")}</p>
        </SheetBody>
      </SheetContent>
    </Sheet>
  );
}
