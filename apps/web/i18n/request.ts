import { notFound } from "next/navigation";
import * as rootParams from "next/root-params";
import { hasLocale } from "next-intl";
import { getRequestConfig } from "next-intl/server";
import { routing } from "./routing";

export default getRequestConfig(async ({ locale: explicit }) => {
  // Route handlers and server actions pass the locale explicitly: root params are not available there.
  const value = explicit ?? (await rootParams.locale());
  if (!hasLocale(routing.locales, value)) notFound();
  return { locale: value, messages: (await import(`../messages/${value}.json`)).default };
});
