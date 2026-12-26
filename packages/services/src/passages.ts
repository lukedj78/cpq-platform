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

/**
 * What a document can hide from a reader but not from a model (F4.2.4): lookalike letters (folded by NFKC),
 * zero-width and bidi marks, control characters, terminal colours and chat-template tokens. Taken out of every
 * passage before it is kept, so what eve reads is what a person sees; turn markers are defused where eve reads the
 * passages, inside their fence (apps/web/agent/lib/tool-call.ts).
 */
const INVISIBLE = /[\u00ad\u180e\u200b-\u200f\u202a-\u202e\u2060-\u2064\u206a-\u206f\ufeff]/g;
/** C0 and C1 control characters, but tab and newline: those are text. */
const isControl = (c: number) => (c < 0x20 && c !== 0x09 && c !== 0x0a) || (c >= 0x7f && c <= 0x9f);
/** A terminal colour: the escape character, `[`, digits and `;`, a letter. */
const COLOUR = /\[[0-9;]*[A-Za-z]/y;
const TOKEN = /<\|[^|>]{0,64}\|>/g;

/** Takes out terminal colours whole, then any other control character. */
function dropControls(text: string): string {
  let out = "";
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    if (c === 0x1b) {
      COLOUR.lastIndex = i + 1;
      if (COLOUR.exec(text)) i = COLOUR.lastIndex - 1;
      continue;
    }
    if (!isControl(c)) out += text[i];
  }
  return out;
}

export function cleanText(text: string): string {
  // Twice: a token split by a zero-width mark only reads whole once the mark is gone.
  const once = dropControls(text.normalize("NFKC")).replace(TOKEN, "").replace(INVISIBLE, "");
  return once.replace(TOKEN, "");
}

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
  for (const line of cleanText(markdown.replace(/\r\n?/g, "\n")).split("\n")) {
    const p = PAGE.exec(line.trim());
    if (p?.[1]) {
      flushPage();
      page = Number(p[1]);
    } else lines.push(line);
  }
  flushPage();
  return out;
}

/** Words as they compare: no Markdown marks, no case, one space. What a table's pipes or a bold cut is still the same. */
export const plainWords = (s: string) =>
  cleanText(s)
    .replace(/[|*_`#]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();

/** Whether a passage or an answer says these very words (F4.3): what makes a quote a source. */
export const saysWords = (text: string, quote: string) => plainWords(text).includes(plainWords(quote));
