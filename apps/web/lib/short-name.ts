/** «Luca D.»: the first name and the surname's initial, as the boards write a byline. */
export function shortName(full: string) {
  const [first, ...rest] = full.trim().split(/\s+/);
  const last = rest.at(-1);
  return last ? `${first} ${last[0]?.toUpperCase()}.` : (first ?? "");
}
