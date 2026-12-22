/** What a customer is and where (G6: "Impresa edile · Bergamo", "Privato · Milano"). */
export const customerDetail = (
  c: { kind: "company" | "person"; sector: string | null; city: string | null },
  t: (key: "kind.person") => string,
) => [c.kind === "person" ? t("kind.person") : c.sector, c.city].filter(Boolean).join(" · ");
