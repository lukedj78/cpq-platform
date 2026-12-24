import "@cpq-platform/ui/globals.css";
import "@cpq-platform/ui/lib/ui-agent-fonts";
import "@cpq-platform/ui/lib/brand-fonts";
import type { Metadata } from "next";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";
import { ClientErrorReporter } from "@/components/observability/client-error-reporter";
import { OfflinePageKeeper } from "@/components/system/offline-page-keeper";
import { ThemeProvider } from "@/components/theme/theme-provider";
import { routing } from "@/i18n/routing";

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Meta");
  return { title: t("title"), description: t("description") };
}

export default async function LocaleLayout({ children }: LayoutProps<"/[locale]">) {
  const locale = await getLocale();
  return (
    <html lang={locale} suppressHydrationWarning className="antialiased">
      <body className="font-sans">
        <ClientErrorReporter />
        <OfflinePageKeeper />
        <NextIntlClientProvider>
          <ThemeProvider>{children}</ThemeProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
