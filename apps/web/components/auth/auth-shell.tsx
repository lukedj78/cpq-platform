import { Card, CardContent } from "@cpq-platform/ui/components/card";
import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import { LocaleSwitch } from "./locale-switch";

/**
 * The frame of every auth screen (wireframes B1–B5): form column on the left with brand, language
 * and footer; on large screens a dark panel on the right with an example rule and total.
 */
export async function AuthShell({ children }: { children: ReactNode }) {
  const t = await getTranslations("AuthShell");
  return (
    <div className="flex min-h-svh bg-background">
      <div className="flex w-full flex-col px-5 py-6 sm:px-12 sm:py-8 lg:w-[600px] lg:shrink-0">
        <header className="flex items-center gap-2.5">
          <span className="flex size-7.5 items-center justify-center rounded-lg bg-foreground font-mono text-caption text-background">
            {t("mark")}
          </span>
          <span className="font-semibold">{t("product")}</span>
          <span className="flex-1" />
          {/* The phone board has no language switch: the device's language decides. */}
          <span className="max-sm:hidden">
            <LocaleSwitch />
          </span>
        </header>
        <main className="flex flex-1 items-start justify-center pt-7 pb-10 sm:items-center sm:py-10">
          <div className="flex w-full max-w-100 flex-col gap-4.5">{children}</div>
        </main>
        <footer className="flex gap-4 text-caption text-muted-foreground max-sm:hidden">
          <span>© {t("year")}</span>
          <span>{t("privacy")}</span>
          <span>{t("terms")}</span>
          <span className="ml-auto">{t("eu")}</span>
        </footer>
      </div>
      {/* Ink panel (the board's #0B1D33, light --foreground), its content in the dark theme. */}
      <aside className="m-3 hidden flex-1 overflow-hidden rounded-2xl bg-foreground lg:flex">
        <div className="dark flex flex-1 flex-col justify-between bg-dot-grid p-12 text-foreground">
          <p className="font-mono text-caption tracking-widest text-muted-foreground">{t("tagline")}</p>
          <div className="flex flex-col items-start gap-3.5">
            <Card size="sm" className="w-100">
              <CardContent>
                <p className="font-mono text-mono-label text-primary">{t("ruleLabel")}</p>
                <p className="mt-1.5">{t("rule")}</p>
              </CardContent>
            </Card>
            <Card size="sm" className="ml-20 w-100">
              <CardContent>
                <div className="flex items-baseline justify-between">
                  <span className="text-muted-foreground">{t("totalLabel")}</span>
                  <span className="font-mono text-heading-sm font-tabular">{t("total")}</span>
                </div>
              </CardContent>
            </Card>
          </div>
          <p className="max-w-115 text-heading leading-claim font-medium tracking-tight">{t("claim")}</p>
        </div>
      </aside>
    </div>
  );
}
