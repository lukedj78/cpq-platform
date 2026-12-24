import { Button } from "@cpq-platform/ui/components/button";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";

/** The mark and the name, going to the home page. */
export function SiteBrand() {
  const t = useTranslations("AuthShell");
  return (
    <Button variant="bare" render={<Link href="/" />}>
      <span className="flex items-center gap-2.5">
        <span className="flex size-7.5 items-center justify-center rounded-lg bg-foreground font-mono text-caption text-background">
          {t("mark")}
        </span>
        <span className="font-semibold">{t("product")}</span>
      </span>
    </Button>
  );
}
