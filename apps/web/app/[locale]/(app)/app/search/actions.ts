"use server";

import { type SearchResults, ServiceError, searchService } from "@cpq-platform/services";
import { requireServiceContext } from "@/lib/server/context";
import { getDb } from "@/lib/server/db";

/** What the palette (board C23) finds as the person types; null when it could not be read. */
export async function searchAction(text: string): Promise<SearchResults | null> {
  try {
    return await searchService.search(getDb(), await requireServiceContext(), text);
  } catch (e) {
    if (e instanceof ServiceError) return null;
    throw e;
  }
}
