/** The seconds to wait when auth refused a request for coming too often (429), else null. */
export function retryAfter(error: unknown): number | null {
  if ((error as { status?: number } | null | undefined)?.status !== 429) return null;
  // Auth's limits count over a minute at most; the wait's exact length is only in a header the client doesn't keep.
  return 60;
}
