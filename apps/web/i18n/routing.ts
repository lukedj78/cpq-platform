import { defineRouting } from "next-intl/routing";

// Italian first: the first tenants are Italian manufacturers. English from day one (golden rule 2).
export const routing = defineRouting({
  locales: ["it", "en"],
  defaultLocale: "it",
});
