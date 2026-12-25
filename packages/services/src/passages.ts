/**
 * A document's passages (F4.2.3): its Markdown cut into pieces eve can quote, each with the page it is on (from the
 * `<!-- page N -->` lines the reading writes into a PDF's Markdown), the heading it sits under and its place in the
 * document. The same Markdown always gives the same passages.
 */
export interface Passage {
  position: number;
  page: number | null;
  heading: string | null;
  text: string;
}

/** A passage is kept under this many characters; short blocks under one heading on one page are joined up to it. */
export const passageSize = 1200;

const PAGE = /^<!--\s*page\s+(\d+)\s*-->$/;
const HEADING = /^#{1,6}\s+(.+?)\s*#*$/;

/** Blocks of a page: runs of lines between blank lines; a table or a list stays one block. */
function blocks(lines: string[]): string[] {
  const out: string[] = [];
  let run: string[] = [];
  const flush = () => {
    const text = run.join("\n").trim();
    if (text) out.push(text);
    run = [];
  };
  for (const line of lines) {
    if (line.trim() === "") flush();
    else if (HEADING.test(line.trim())) {
      flush();
      out.push(line.trim());
    } else run.push(line);
  }
  flush();
  return out;
}

/** A block longer than a passage, cut at line ends, or at spaces for a single long line. */
function cut(text: string): string[] {
  if (text.length <= passageSize) return [text];
  const out: string[] = [];
  let now = "";
  for (const piece of text.includes("\n") ? text.split("\n") : text.split(" ")) {
    const glue = text.includes("\n") ? "\n" : " ";
    if (now && now.length + glue.length + piece.length > passageSize) {
      out.push(now);
      now = "";
    }
    now = now ? `${now}${glue}${piece}` : piece;
    while (now.length > passageSize) {
      out.push(now.slice(0, passageSize));
      now = now.slice(passageSize);
    }
  }
  if (now) out.push(now);
  return out;
}

export function passagesOf(markdown: string): Passage[] {
  const out: Passage[] = [];
  let page: number | null = null;
  let heading: string | null = null;
  let lines: string[] = [];
  const add = (text: string) => {
    const last = out.at(-1);
    if (last && last.page === page && last.heading === heading && last.text.length + 2 + text.length <= passageSize)
      last.text = `${last.text}\n\n${text}`;
    else out.push({ position: out.length, page, heading, text });
  };
  const flushPage = () => {
    for (const block of blocks(lines)) {
      const h = HEADING.exec(block);
      if (h?.[1]) heading = h[1].slice(0, 200);
      else for (const piece of cut(block)) add(piece);
    }
    lines = [];
  };
  for (const line of markdown.replace(/\r\n?/g, "\n").split("\n")) {
    const p = PAGE.exec(line.trim());
    if (p?.[1]) {
      flushPage();
      page = Number(p[1]);
    } else lines.push(line);
  }
  flushPage();
  return out;
}
