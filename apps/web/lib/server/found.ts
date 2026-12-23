import { ServiceError } from "@cpq-platform/services";
import { notFound } from "next/navigation";

/**
 * What an address with an id points to, or the "this page doesn't exist" page (board Z1): a link that was cut, an id
 * of another organization, something deleted, or a page the person's role doesn't open.
 */
export async function found<T>(asked: Promise<T>): Promise<T> {
  try {
    return await asked;
  } catch (e) {
    if (e instanceof ServiceError && (e.code === "not_found" || e.code === "forbidden")) notFound();
    throw e;
  }
}
