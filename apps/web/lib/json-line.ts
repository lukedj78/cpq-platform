/**
 * The line of `text` where the value at `path` starts, counted from 1: what a person looks for in their editor when a
 * file is refused. A path the text does not have answers with the closest value that holds it. `text` is valid JSON.
 */
export function jsonLine(text: string, path: readonly (string | number)[]): number {
  let at = 0;
  let found = 0;
  const space = () => {
    while (/\s/.test(text[at] ?? "")) at++;
  };
  const string = (): string => {
    const start = at++;
    while (text[at] !== '"') at += text[at] === "\\" ? 2 : 1;
    return JSON.parse(text.slice(start, ++at)) as string;
  };
  /** Reads one value; `rest` is what is left of the path inside it, null off the path. */
  const value = (rest: readonly (string | number)[] | null): void => {
    space();
    if (rest) found = at;
    const open = text[at];
    if (open === '"') {
      string();
      return;
    }
    if (open !== "{" && open !== "[") {
      while (at < text.length && !/[\s,\]}]/.test(text[at] ?? "")) at++;
      return;
    }
    const close = open === "{" ? "}" : "]";
    at++;
    space();
    for (let i = 0; text[at] !== close; i++) {
      let key: string | number = i;
      if (open === "{") {
        key = string();
        space();
        at++;
      }
      value(rest?.length && String(rest[0]) === String(key) ? rest.slice(1) : null);
      space();
      if (text[at] === ",") at++;
      space();
    }
    at++;
  };
  value(path);
  return text.slice(0, found).split("\n").length;
}
