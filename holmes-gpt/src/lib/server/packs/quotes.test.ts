import { describe, expect, it } from "vitest";
import { renderMarkdown } from "$lib/utils/markdown";
import { hasPassages, type Passage } from "./passages";
import {
  expandMarkers,
  expandStream,
  neutralizeQuotes,
  quoteBlock,
  retrieve,
} from "./quotes";

const P: Passage = {
  id: "t-1",
  work: "Scientific Christian Mental Practice",
  year: 1958,
  section: "Fearlessness",
  page: 197,
  attribution: "signed",
  text: "All seeds have their seed within themselves.",
};
const refs = new Map([["Q1", P]]);

async function collect(chunks: string[]): Promise<string> {
  async function* gen() {
    yield* chunks;
  }
  let out = "";
  for await (const c of expandStream(gen(), refs)) out += c;
  return out;
}

describe("quote markers", () => {
  it("become the stored passage with its citation, word for word", () => {
    const out = expandMarkers("Consider this.\n[[Q1]]\nSit with it.", refs);
    expect(out).toContain(`> ${P.text}`);
    expect(out).toContain(
      "> (Scientific Christian Mental Practice (1958), Fearlessness, p. 197)",
    );
  });

  it("drop unknown labels instead of showing them", () => {
    expect(expandMarkers("Here [[Q7]] there", refs)).toBe("Here  there");
  });

  it("expand when a marker is split across stream chunks", async () => {
    const out = await collect(["Read this:\n[", "[Q", "1", "]]\nThen rest."]);
    // Chunked output may keep an extra blank line, which renders the same.
    const squash = (s: string) => s.replace(/\n{3,}/g, "\n\n");
    expect(squash(out)).toBe(
      expandMarkers("Read this:\n[[Q1]]\nThen rest.", refs),
    );
    expect(out).toContain(P.text);
  });

  it("let a stray [[ through when it never closes", async () => {
    expect(await collect(["a [[ b", " and more text here"])).toBe(
      "a [[ b and more text here",
    );
  });
});

describe("model-typed quote lines", () => {
  it("never render as a quote block", () => {
    const faked = '> "I have always taught that fear is faith upside down."';
    const html = renderMarkdown(neutralizeQuotes(faked));
    expect(html).not.toContain("<blockquote>");
  });

  it("are caught at a line start that falls on a chunk boundary", async () => {
    const out = await collect(["First line.\n", "> invented quote"]);
    expect(out).not.toMatch(/(^|\n)>/);
  });

  it("leave server quotes intact", () => {
    const html = renderMarkdown(expandMarkers("[[Q1]]", refs));
    expect(html).toContain("<blockquote>");
    expect(html).toContain(
      "<cite>Scientific Christian Mental Practice (1958), Fearlessness, p. 197</cite>",
    );
  });
});

// Needs the private indexes on disk (scripts/sync-packs.sh); a clone without
// them skips, as passages.test.ts does.
const withPacks = hasPassages("holmes") ? describe : describe.skip;

withPacks("retrieval prompt", () => {
  it("makes quoting optional and forbids typing the passage", () => {
    const { block, refs: r } = retrieve("holmes", "fear faith");
    expect(r.size).toBeGreaterThan(0);
    expect(block).toContain("Quoting is optional");
    expect(block).toContain("Most answers should quote nothing");
    expect(block).toContain("Do not type the passage");
    expect(block).toContain("[Q1]");
  });

  it("returns nothing for a pack without an index", () => {
    const { block, refs: r } = retrieve("no-such-pack", "fear");
    expect(block).toBe("");
    expect(r.size).toBe(0);
  });

  it("only ever hands out passages the teacher wrote", () => {
    const { refs: r } = retrieve("hopkins", "spiritual law natural world");
    for (const p of r.values()) expect(p.attribution).toBe("signed");
  });

  it("quotes exactly what the index holds", () => {
    const { refs: r } = retrieve("holmes", "treatment");
    const [label, p] = [...r][0];
    expect(expandMarkers(`[[${label}]]`, r)).toBe(quoteBlock(p));
  });
});

describe("aborted replies", () => {
  it("do not leave an unhandled rejection behind", async () => {
    const { withQuotes } = await import("../claude");
    const unhandled: unknown[] = [];
    const onUnhandled = (e: unknown) => unhandled.push(e);
    process.on("unhandledRejection", onUnhandled);
    try {
      async function* rest() {
        yield " more";
      }
      const done = Promise.reject(new Error("Request was aborted."));
      done.catch(() => {});
      await withQuotes({ first: "Hello", rest: rest(), done }, refs);
      await new Promise((r) => setTimeout(r, 20));
      expect(unhandled).toEqual([]);
    } finally {
      process.off("unhandledRejection", onUnhandled);
    }
  });
});

describe("verse keeps its lines", () => {
  const poem: Passage = {
    id: "conduct-of-life-1860-00001",
    work: "The Conduct of Life",
    year: 1860,
    section: "Fate",
    page: null,
    attribution: "signed",
    form: "verse",
    text: "Delicate omens traced in air\nTo the lone bard true witness bare;\nBirds with auguries on their wings",
  };

  it("renders each line as its own quoted line with a hard break", () => {
    const out = quoteBlock(poem);
    expect(out).toContain("> Delicate omens traced in air  \n");
    expect(out).toContain("> To the lone bard true witness bare;  \n");
    // The last line of the poem takes no trailing break.
    expect(out).toContain("> Birds with auguries on their wings\n");
    expect(out).toContain("> (The Conduct of Life (1860), Fate)");
  });

  it("never runs the poem together into a sentence", () => {
    expect(quoteBlock(poem)).not.toContain("traced in air To the lone bard");
  });

  it("renders to HTML with the line breaks a reader can see", () => {
    const refs = new Map([["Q1", poem]]);
    const html = renderMarkdown(expandMarkers("[[Q1]]", refs));
    expect(html).toContain("<blockquote>");
    // Two breaks between the poem's three lines, so it reads as verse.
    expect((html.match(/<br\s*\/?>/g) ?? []).length).toBeGreaterThanOrEqual(2);
  });

  it("expands a marker to the verse block", () => {
    const refs = new Map([["Q1", poem]]);
    const out = expandMarkers("Consider this:\n[[Q1]]\n", refs);
    expect(out).toContain("> Delicate omens traced in air  ");
    expect(out).not.toContain("[[Q1]]");
  });
});
