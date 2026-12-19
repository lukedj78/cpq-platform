import { buttonVariants } from "@cpq-platform/ui/components/button-variants";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";

export default async function HomePage() {
  const t = await getTranslations("Home");
  return (
    <main className="mx-auto flex min-h-svh max-w-3xl flex-col justify-center gap-6 px-6 py-16">
      <p className="font-mono text-xs uppercase tracking-wider text-muted-foreground">{t("eyebrow")}</p>
      <h1 className="text-4xl font-medium tracking-tight text-balance">{t("title")}</h1>
      <p className="max-w-prose text-lg text-muted-foreground">{t("lead")}</p>
      <div>
        <Link href="/sign-in" className={buttonVariants()}>
          {t("signIn")}
        </Link>
      </div>
    </main>
  );
}
