// Retrieval over a teacher's own published words.
//
// The index is built in the private research repository and is NOT part of this
// one: each pack is a directory under PACKS_DIR holding one passages.jsonl.
// Each record is a short passage with the work it came from, so an answer can
// quote and cite instead of paraphrasing.
//
// The app runs without any of them, and every teacher stays listed: a pack is
// servable on its status and persona, not on its index. A teacher whose index
// is missing answers in their own idiom and quotes nothing, and
// hooks.server.ts names them in the log at boot. That is what an outside
// contributor gets from a clone with no packs — a running app they can work on,
// which is the point of keeping the corpora out of this repository.
//
// Only "signed" passages may be quoted as the teacher's words. "introduced"
// marks a book a teacher wrote an introduction to but did not write: citable as
// something they introduced, never quotable as them. `quotable()` is the gate.

import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";

export type Attribution = "signed" | "introduced";

/**
 * Prose or verse. Absent means prose, so the indexes built before this
 * existed stay valid.
 *
 * It matters because verse cannot survive being joined into a paragraph: the
 * line breaks are part of what the teacher wrote, and a poem run together
 * reads as a sentence they never set down. A record marked "verse" keeps its
 * newlines, and quoteBlock() renders them.
 */
export type PassageForm = "prose" | "verse";

export interface Passage {
  id: string;
  work: string;
  year: number | null;
  /** Chapter or section, when the scan records one. */
  section: string | null;
  /** Printed page, when the scan carries running heads. Null is honest: some
   *  editions have no page structure in the text, and a wrong page is worse
   *  than none. */
  page: number | null;
  attribution: Attribution;
  /** Absent means prose. */
  form?: PassageForm;
  text: string;
}

/** Where the packs are. `packs/` beside the app unless PACKS_DIR says otherwise. */
export function packsDir(): string {
  const configured = process.env.PACKS_DIR?.trim();
  return configured ? resolve(configured) : resolve(process.cwd(), "packs");
}

function indexPath(packId: string): string {
  return join(packsDir(), packId, "passages.jsonl");
}

const STOP = new Set(
  `a an and are as at be but by for from had has have he her his i if in into is it
   its me my no not of on or our she so than that the their them then there these
   they this to us was we were what when which who will with you your`.split(
    /\s+/,
  ),
);

/** Crude suffix stripping. Enough to match "healing" with "heal", no more. */
function stem(w: string): string {
  for (const suffix of ["ings", "ing", "ness", "ed", "es", "s", "ly"]) {
    if (w.length > suffix.length + 3 && w.endsWith(suffix)) {
      return w.slice(0, -suffix.length);
    }
  }
  return w;
}

function tokens(text: string): string[] {
  const words = text.toLowerCase().match(/[a-z]+/g) ?? [];
  return words.filter((w) => !STOP.has(w)).map(stem);
}

interface Index {
  passages: Passage[];
  termFreq: Map<string, number>[];
  lengths: number[];
  avgLength: number;
  docFreq: Map<string, number>;
}

const indexes = new Map<string, Index>();

function build(packId: string): Index {
  const path = indexPath(packId);
  if (!existsSync(path)) {
    throw new Error(
      `No passage index for pack "${packId}": nothing at ${path}. ` +
        `Run scripts/sync-packs.sh, or set PACKS_DIR.`,
    );
  }
  const raw = readFileSync(path, "utf8");

  const passages: Passage[] = [];
  for (const line of raw.split("\n")) {
    if (line.trim() !== "") passages.push(JSON.parse(line) as Passage);
  }

  const termFreq: Map<string, number>[] = [];
  const lengths: number[] = [];
  const docFreq = new Map<string, number>();

  for (const passage of passages) {
    const counts = new Map<string, number>();
    // The section heading is searched along with the body. A poem's title is
    // often the only place its subject is named: "Brahma" appears nowhere in
    // the lines of Brahma, which say "Brahmin", so asking for the poem by name
    // found nothing. Counted once each, so a heading points at its passage
    // without outweighing the words themselves. The work title is left out: it
    // repeats across every passage of a volume and names nothing particular.
    const terms = tokens(passage.text);
    if (passage.section) {
      for (const term of new Set(tokens(passage.section))) terms.push(term);
    }
    for (const term of terms) counts.set(term, (counts.get(term) ?? 0) + 1);
    for (const term of counts.keys()) {
      docFreq.set(term, (docFreq.get(term) ?? 0) + 1);
    }
    termFreq.push(counts);
    lengths.push(terms.length);
  }

  const avgLength = lengths.reduce((a, b) => a + b, 0) / (lengths.length || 1);
  return { passages, termFreq, lengths, avgLength, docFreq };
}

function indexFor(packId: string): Index {
  let index = indexes.get(packId);
  if (!index) {
    index = build(packId);
    indexes.set(packId, index);
  }
  return index;
}

export interface Hit {
  passage: Passage;
  score: number;
}

export interface SearchOptions {
  /** How many passages to return. */
  limit?: number;
  /** Keep only passages the teacher actually wrote. Default true. */
  quotableOnly?: boolean;
}

const K1 = 1.5;
const B = 0.75;

/** BM25 over one pack's passages. No embeddings, no network, no API cost. */
export function search(
  packId: string,
  query: string,
  { limit = 6, quotableOnly = true }: SearchOptions = {},
): Hit[] {
  const index = indexFor(packId);
  const terms = tokens(query);
  if (terms.length === 0) return [];

  const N = index.passages.length;
  const hits: Hit[] = [];

  for (let i = 0; i < N; i++) {
    const passage = index.passages[i];
    if (quotableOnly && passage.attribution !== "signed") continue;

    let score = 0;
    for (const term of terms) {
      const freq = index.termFreq[i].get(term);
      if (!freq) continue;
      const df = index.docFreq.get(term) ?? 0;
      const idf = Math.log(1 + (N - df + 0.5) / (df + 0.5));
      const norm = 1 - B + (B * index.lengths[i]) / index.avgLength;
      score += idf * ((freq * (K1 + 1)) / (freq + K1 * norm));
    }
    if (score > 0) hits.push({ passage, score });
  }

  hits.sort((a, b) => b.score - a.score);
  return hits.slice(0, limit);
}

/** True when this passage may be quoted as the teacher's own words. */
export function quotable(passage: Passage): boolean {
  return passage.attribution === "signed";
}

/** "The Science of Mind (1926), p. 12" — only the parts the record actually has. */
export function cite(passage: Passage): string {
  let out = passage.work;
  if (passage.year) out += ` (${passage.year})`;
  if (passage.section) out += `, ${passage.section}`;
  if (passage.page) out += `, p. ${passage.page}`;
  return out;
}

/**
 * Whether a pack has an index to search.
 *
 * Checked on disk every time rather than cached: a deploy can drop a pack in
 * beside a running app, and a stale "no" would hide a teacher until restart.
 * Once a pack is loaded the parsed index is cached, so this costs one stat.
 */
export function hasPassages(packId: string): boolean {
  return indexes.has(packId) || existsSync(indexPath(packId));
}

export function passageCount(packId: string): number {
  return indexFor(packId).passages.length;
}
