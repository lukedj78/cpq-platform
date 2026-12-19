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
          <span className="flex size-7.5 items-center justify-center rounded-lg bg-foreground font-mono text-xs text-background">
            {t("mark")}
          </span>
          <span className="font-semibold">{t("product")}</span>
          <span className="flex-1" />
          <LocaleSwitch />
        </header>
        <main className="flex flex-1 items-center justify-center py-10">
          <div className="flex w-full max-w-100 flex-col gap-4.5">{children}</div>
        </main>
        <footer className="flex gap-4 text-xs text-muted-foreground">
          <span>© {t("year")}</span>
          <span>{t("privacy")}</span>
          <span>{t("terms")}</span>
          <span className="ml-auto">{t("eu")}</span>
        </footer>
      </div>
      <aside className="dark m-3 hidden flex-1 flex-col justify-between overflow-hidden rounded-2xl bg-background bg-dot-grid p-12 text-foreground lg:flex">
        <p className="font-mono text-xs tracking-wide text-muted-foreground">{t("tagline")}</p>
        <div className="flex flex-col items-start gap-3.5">
          <Card size="sm" className="w-90">
            <CardContent>
              <p className="font-mono text-xs text-primary">{t("ruleLabel")}</p>
              <p className="mt-1.5">{t("rule")}</p>
            </CardContent>
          </Card>
          <Card size="sm" className="ml-20 w-90">
            <CardContent>
              <div className="flex items-baseline justify-between">
                <span className="text-muted-foreground">{t("totalLabel")}</span>
                <span className="font-mono text-2xl font-tabular">{t("total")}</span>
              </div>
            </CardContent>
          </Card>
        </div>
        <p className="max-w-115 text-3xl font-medium leading-tight tracking-tight">{t("claim")}</p>
      </aside>
    </div>
  );
}
