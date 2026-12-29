// Quotation by reference.
//
// The model is never trusted to type a teacher's words. It is shown a few
// retrieved passages labelled Q1, Q2 ... and, if one genuinely fits, writes the
// marker [[Q2]] on its own line. The server swaps the marker for the stored
// passage, word for word, with its citation. A quote a reader sees is therefore
// always the indexed text, never the model's memory of it.
//
// Quoting is optional. Most answers should quote nothing.

import type { Passage } from "./passages";
import { cite, hasPassages, search } from "./passages";

export type QuoteRefs = ReadonlyMap<string, Passage>;

export interface Retrieved {
  /** Text for the system prompt; empty when nothing relevant was found. */
  block: string;
  /** Marker label to passage, for expanding the reply. */
  refs: QuoteRefs;
}

const MARKER = /\[\[\s*(Q\d{1,2})\s*\]\]/g;

export function retrieve(packId: string, query: string, limit = 4): Retrieved {
  const refs = new Map<string, Passage>();
  if (!hasPassages(packId)) return { block: "", refs };
  const hits = search(packId, query, { limit });
  if (hits.length === 0) return { block: "", refs };

  hits.forEach((h, i) => refs.set(`Q${i + 1}`, h.passage));
  const items = [...refs]
    .map(
      ([label, p]) =>
        `[${label}]${p.form === "verse" ? " [verse]" : ""} (${cite(p)})\n${p.text}`,
    )
    .join("\n\n");

  const block = `\n\n**PASSAGES FROM THE PUBLISHED WRITING (optional):**
These were retrieved by keyword for this question. They may or may not fit it.

${items}

How to use them:
- Quoting is optional. Most answers should quote nothing. Quote at most one passage, and only when it speaks directly to the question.
- To quote, put the marker on a line by itself, for example:
[[Q1]]
The app replaces the marker with the exact passage and its citation. Do not type the passage, any part of it, or its citation yourself, and never put your own words in quotation marks.
- A passage marked [verse] is poetry. Quote it only by its marker; its line breaks are part of it and the app keeps them.
- You may draw on the ideas of these passages in your own words without quoting.
- If none of them fits, ignore them and answer in your own voice. Do not mention that they were provided.`;

  return { block, refs };
}

/**
 * The quote block a marker becomes: Markdown "> " lines, citation last.
 *
 * Verse keeps its line breaks. Inside a blockquote consecutive lines would
 * otherwise reflow into one paragraph, so each line but the last ends with
 * the two spaces that make a hard break.
 */
export function quoteBlock(p: Passage): string {
  if (p.form === "verse") {
    const lines = p.text.split("\n").map((l) => l.trim());
    const body = lines.map((l, i) =>
      i < lines.length - 1 ? `> ${l}  ` : `> ${l}`,
    );
    return `\n\n${body.join("\n")}\n>\n> (${cite(p)})\n\n`;
  }
  return `\n\n> ${p.text}\n> (${cite(p)})\n\n`;
}

/**
 * A "> " line renders as a quote block, which readers will take for the
 * teacher's verified words. Only quoteBlock() may produce one, so a ">" the
 * model writes at the start of a line is turned into a plain angle quote.
 * `atLineStart` says whether the text begins a line (true at stream start).
 */
export function neutralizeQuotes(text: string, atLineStart = true): string {
  return text.replace(
    atLineStart ? /(^|\n)([ \t]*)>/g : /(\n)([ \t]*)>/g,
    "$1$2\u203a",
  );
}

/** Replaces every complete marker. Unknown labels are dropped, never shown. */
export function expandMarkers(
  text: string,
  refs: QuoteRefs,
  atLineStart = true,
): string {
  return neutralizeQuotes(text, atLineStart)
    .replace(MARKER, (_m, label: string) => {
      const p = refs.get(label);
      return p ? quoteBlock(p) : "";
    })
    .replace(/\n{3,}/g, "\n\n");
}

/**
 * Expands markers in a stream of chunks. A marker can arrive split across
 * chunks ("[[Q", "1]]"), so text from an unclosed "[[" onwards is held back
 * until it closes, or until the stream ends.
 */
export async function* expandStream(
  chunks: AsyncIterable<string>,
  refs: QuoteRefs,
): AsyncGenerator<string> {
  let held = "";
  let atLineStart = true;
  const emit = (text: string) => {
    const out = expandMarkers(text, refs, atLineStart);
    if (text) atLineStart = text.endsWith("\n");
    return out;
  };
  for await (const chunk of chunks) {
    held += chunk;
    let cut = held.length;
    const open = held.lastIndexOf("[[");
    if (open !== -1 && held.indexOf("]]", open) === -1) {
      // A marker is short. Past 12 characters it is not one: let it through.
      if (held.length - open <= 12) cut = open;
    } else if (held.endsWith("[")) {
      cut = held.length - 1;
    }
    const out = emit(held.slice(0, cut));
    held = held.slice(cut);
    if (out) yield out;
  }
  const rest = emit(held);
  if (rest) yield rest;
}
