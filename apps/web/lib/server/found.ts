import { ServiceError } from "@cpq-platform/services";
import { notFound } from "next/navigation";

/**
 * What an address with an id points to, or the "this page doesn't exist" page (board Z1): a link that was cut, an id
 * of another organization, something deleted, a page the person's role doesn't open, or an id that isn't one.
 */
export async function found<T>(asked: Promise<T>): Promise<T> {
  try {
    return await asked;
  } catch (e) {
    if (e instanceof ServiceError && (e.code === "not_found" || e.code === "forbidden")) notFound();
    if (malformedId(e)) notFound();
    throw e;
  }
}

/** Postgres refuses the text as an id (invalid_text_representation); Drizzle wraps its error as the cause. */
function malformedId(e: unknown): boolean {
  for (let x = e; x instanceof Error; x = x.cause) if ((x as { code?: unknown }).code === "22P02") return true;
  return false;
}
