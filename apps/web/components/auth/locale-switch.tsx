"use client";

import { NativeSelect, NativeSelectOption } from "@cpq-platform/ui/components/native-select";
import { useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { usePathname, useRouter } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";

/** Language of the auth screens (top right on the boards). */
export function LocaleSwitch() {
  const t = useTranslations("AuthShell");
  const locale = useLocale();
  const pathname = usePathname();
  const router = useRouter();
  const search = useSearchParams();
  return (
    <NativeSelect
      size="sm"
      borderless
      aria-label={t("language")}
      value={locale}
      // Keeps ?next= and the like across the switch.
      onChange={(e) =>
        router.replace({ pathname, query: Object.fromEntries(search.entries()) }, { locale: e.target.value })
      }
    >
      {routing.locales.map((l) => (
        <NativeSelectOption key={l} value={l}>
          {t(`locales.${l}`)}
        </NativeSelectOption>
      ))}
    </NativeSelect>
  );
}
