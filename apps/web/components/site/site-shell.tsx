import { Separator } from "@cpq-platform/ui/components/separator";
import { SiteEyebrow } from "@cpq-platform/ui/components/site-section";
import { useTranslations } from "next-intl";
import { type ReactNode, Suspense } from "react";
import { LocaleSwitch } from "@/components/auth/locale-switch";
import { CookieNotice } from "./cookie-notice";
import { SiteBrand } from "./site-brand";
import { SiteButton } from "./site-button";
import { footerLinks } from "./site-links";
import { SiteMenu, SiteNav } from "./site-nav";

/** The frame of every public page (boards A1–A11): the bar, the page, the footer and the note on cookies. */
export function SiteShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-svh flex-col bg-background">
      <SiteHeader />
      <main className="flex flex-1 flex-col">{children}</main>
      <SiteFooter />
      <CookieNotice />
    </div>
  );
}

function SiteHeader() {
  const t = useTranslations("Site");
  return (
    <header className="border-b border-border bg-background px-4 md:px-8 lg:px-16">
      <div className="mx-auto flex h-15 max-w-328 items-center gap-7 md:h-17">
        <SiteBrand />
        <SiteNav />
        <span className="flex-1" />
        <SiteButton variant="site-ink" className="max-md:hidden" href="/sign-in">
          {t("signIn")}
        </SiteButton>
        <SiteButton className="max-md:hidden" href="/demo">
          {t("demo")}
        </SiteButton>
        <SiteMenu />
      </div>
    </header>
  );
}

function SiteFooter() {
  const t = useTranslations("Site");
  const shell = useTranslations("AuthShell");
  return (
    <footer className="border-t border-border bg-canvas px-5 py-8 md:px-8 md:py-12 lg:px-16">
      <div className="mx-auto flex max-w-328 flex-col gap-7">
        <div className="grid grid-cols-2 gap-7 md:grid-cols-[1.4fr_repeat(4,1fr)]">
          <div className="flex flex-col items-start gap-2.5 max-md:hidden">
            <SiteBrand />
            <span className="text-label leading-normal text-ink-quiet">{t("footer.eu")}</span>
          </div>
          {footerLinks.map((group) => (
            <div key={group.key} className="flex flex-col items-start gap-2">
              <SiteEyebrow level={2}>{t(`footer.${group.key}`)}</SiteEyebrow>
              {group.links.map((link) => (
                <SiteButton key={link.key} variant="footer" href={link.href}>
                  {link.key === "demo" || link.key === "trust" ? t(link.key) : t(`footer.${link.key}`)}
                </SiteButton>
              ))}
            </div>
          ))}
        </div>
        <div className="flex flex-col gap-4 text-caption text-muted-foreground">
          <Separator />
          <div className="flex items-center gap-4">
            <span>
              © {shell("year")} {shell("product")}
            </span>
            <span className="flex-1" />
            <SiteButton variant="footer" size="inline" href="/legal/cookies">
              {t("footer.cookies")}
            </SiteButton>
            {/* It reads ?next= and the like, known only in the browser on a page made ahead of time. */}
            <Suspense>
              <span className="-my-2">
                <LocaleSwitch />
              </span>
            </Suspense>
          </div>
        </div>
      </div>
    </footer>
  );
}
