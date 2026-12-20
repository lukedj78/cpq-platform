import { notFound } from "next/navigation";

/**
 * Every address under a language that no page matches. Without it Next answers with its own 404, outside the locale's
 * layout; this way `[locale]/not-found.tsx` (board Z1) shows, in the visitor's language.
 */
export default function CatchAll() {
  notFound();
}
