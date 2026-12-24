/** Only same-site paths: an open redirect would turn the sign-in page into a phishing relay. */
export function safeNext(next: string | undefined) {
  return next?.startsWith("/") && !next.startsWith("//") && !next.startsWith("/\\") ? next : "/app";
}
