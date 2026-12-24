/** The public site's pages, in the header's order (boards A1–A10). Developers (A4) and Pricing (A5) join with theirs. */
export const mainLinks = [
  { key: "product", href: "/product" },
  { key: "industries", href: "/#industries" },
  { key: "trust", href: "/trust" },
] as const;

export const footerLinks = [
  {
    key: "product",
    links: [
      { key: "engine", href: "/product#engine" },
      { key: "eve", href: "/product#eve" },
      { key: "editor", href: "/product#editor" },
      { key: "widget", href: "/product#widget" },
      { key: "api", href: "/product#api" },
    ],
  },
  {
    key: "industries",
    links: [
      { key: "windows", href: "/industries/serramenti" },
      { key: "awnings", href: "/industries/tende-pergole" },
    ],
  },
  {
    key: "tryIt",
    links: [
      { key: "widgetDemo", href: "/demo/widget" },
      { key: "demo", href: "/demo" },
    ],
  },
  {
    key: "company",
    links: [
      { key: "trust", href: "/trust" },
      { key: "contact", href: "/contact" },
      { key: "privacy", href: "/legal/privacy" },
      { key: "terms", href: "/legal/terms" },
    ],
  },
] as const;
