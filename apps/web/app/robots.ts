import type { MetadataRoute } from "next";

/** While the platform is private, no page is for search engines (launch-audit, 2026-12-25). */
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", disallow: "/" } };
}
