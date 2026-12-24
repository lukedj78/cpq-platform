import { Button } from "@cpq-platform/ui/components/button";
import { Card } from "@cpq-platform/ui/components/card";
import { Icon, type IconName } from "@cpq-platform/ui/components/icon";
import { Stage } from "@cpq-platform/ui/components/stage";
import { useLocale, useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { Link } from "@/i18n/navigation";

/**
 * The page in place of the one asked for (boards Z1, Z2, Z6, Z7, Z8): brand on top, what happened and what to do on the
 * left, the status code on a dotted stage on the right. On a phone: the brand, the words in the middle and one button at
 * the foot. Drawn on the server or, for an error, in the browser.
 */
export function SystemPage({
  icon,
  eyebrow,
  title,
  text,
  code,
  stamp,
  children,
  actions,
  foot,
}: {
  icon: IconName;
  eyebrow: string;
  title: string;
  text: string;
  /** The status code on the stage. */
  code: string;
  /** Under the code: when it happened, for whoever reports it. */
  stamp?: ReactNode;
  /** Between the words and the actions (Z1's shortcuts). */
  children?: ReactNode;
  actions: ReactNode;
  /** The phone's button at the foot, in place of the way home. */
  foot?: ReactNode;
}) {
  const t = useTranslations("SystemPage");
  const shell = useTranslations("AuthShell");
  const locale = useLocale();
  return (
    <div className="flex min-h-svh flex-col bg-background max-sm:gap-4 max-sm:px-5 max-sm:py-7">
      <header className="flex items-center gap-2.5 sm:box-content sm:h-16 sm:border-b sm:border-border sm:px-10">
        <span className="flex size-7.5 items-center justify-center rounded-lg bg-foreground font-mono text-caption text-background">
          {shell("mark")}
        </span>
        <span className="font-semibold">{shell("product")}</span>
        <span className="flex-1" />
        <span className="flex gap-2.5 text-ink-soft max-sm:hidden">
          <span>{t("status")}</span>
          <span>{t("help")}</span>
        </span>
      </header>
      <main className="grid flex-1 items-center gap-16 sm:px-10 lg:grid-cols-[1.1fr_1fr] lg:px-30">
        <div className="flex flex-col gap-4.5 max-sm:gap-3.5">
          <Icon name={icon} size={32} tone="brand" className="mb-1.75 sm:hidden" />
          <p className="font-mono text-mono-label leading-mono-label font-medium sm:leading-normal tracking-wide text-muted-foreground uppercase max-sm:pb-px">
            {eyebrow}
          </p>
          <h1 className="text-headline-system-sm leading-headline-system-sm font-medium tracking-headline-system sm:text-headline-system sm:leading-headline-system">
            {title}
          </h1>
          <p className="max-w-130 text-ink-quiet sm:text-lead-system">{text}</p>
          {children}
          <span className="mt-1.5 flex gap-2.5 max-sm:hidden">{actions}</span>
        </div>
        <Stage className="h-110 max-lg:hidden">
          <Card padding="lg" gap="board" raised className="w-75 items-start text-start">
            <Icon name={icon} size={28} tone="brand" />
            <span className="font-mono text-figure-system font-medium tracking-tight">{code}</span>
            {stamp ? <span className="font-mono text-caption text-muted-foreground">{stamp}</span> : null}
          </Card>
        </Stage>
      </main>
      <span className="flex sm:hidden">
        {foot ?? (
          <Button size="bar" render={<Link href="/app" />}>
            {t("home")}
          </Button>
        )}
      </span>
      <footer className="box-content flex h-14 items-center gap-5 border-t border-border px-10 text-caption text-muted-foreground max-sm:hidden">
        <span>
          © {shell("year")} {shell("product")}
        </span>
        <span className="flex-1" />
        <span>{shell("privacy")}</span>
        <span>{shell("terms")}</span>
        <span>{shell(`locales.${locale}`)}</span>
      </footer>
    </div>
  );
}
