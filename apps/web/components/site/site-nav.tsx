"use client";

import { Icon } from "@cpq-platform/ui/components/icon";
import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@cpq-platform/ui/components/sheet";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { usePathname } from "@/i18n/navigation";
import { SiteButton } from "./site-button";
import { mainLinks } from "./site-links";

/** The page a link of the header stands for: the sectors' own pages light «Settori», the widget's demo «Prodotto». */
function useCurrent() {
  const pathname = usePathname();
  if (pathname.startsWith("/industries")) return "industries";
  if (pathname === "/demo/widget") return "product";
  return mainLinks.find((link) => link.href === pathname)?.key;
}

/** The header's pages on a computer. */
export function SiteNav() {
  const t = useTranslations("Site");
  const current = useCurrent();
  return (
    <nav aria-label={t("nav")} className="ms-6 flex gap-6 max-md:hidden">
      {mainLinks.map((link) => (
        <SiteButton
          key={link.key}
          variant="site"
          aria-current={link.key === current ? "page" : undefined}
          href={link.href}
        >
          {t(link.key)}
        </SiteButton>
      ))}
    </nav>
  );
}

/** The same pages on a phone, behind the menu button: the whole screen, a row for each. */
export function SiteMenu() {
  const t = useTranslations("Site");
  const current = useCurrent();
  const [open, setOpen] = useState(false);
  const rows = [...mainLinks, { key: "demo", href: "/demo" }, { key: "signIn", href: "/sign-in" }] as const;
  return (
    <Sheet side="top" open={open} onOpenChange={setOpen}>
      <SheetTrigger variant="ghost" size="touch" aria-label={t("menu")} className="md:hidden">
        <Icon name="menu" size={22} />
      </SheetTrigger>
      <SheetContent
        flat
        close="large"
        closeLabel={t("close")}
        padding="compact"
        className="data-[side=top]:h-dvh data-[side=top]:max-h-none"
      >
        <SheetHeader>
          <SheetTitle>{t("menuTitle")}</SheetTitle>
        </SheetHeader>
        <SheetBody>
          <nav aria-label={t("nav")} className="flex flex-col">
            {rows.map((link) => (
              <SiteButton
                key={link.key}
                variant="section-row"
                aria-current={link.key === current ? "page" : undefined}
                href={link.href}
                onNavigate={() => setOpen(false)}
              >
                {t(link.key)}
              </SiteButton>
            ))}
          </nav>
        </SheetBody>
      </SheetContent>
    </Sheet>
  );
}
