import { describe, expect, it } from "vitest";
import { cite, hasPassages, passageCount, quotable, search } from "./passages";
import { quoteBlock } from "./quotes";

// The indexes are not in this repository (docs/PACKS.md), so this checks the
// built index when one is present and stays quiet when it is not. Run
// scripts/sync-packs.sh first to exercise it.
const built = hasPassages("emerson");

describe.skipIf(!built)("the built Emerson index", () => {
  it("holds his whole corpus", () => {
    expect(passageCount("emerson")).toBeGreaterThan(10000);
  });

  it("quotes his own prose and cites the work and the essay", () => {
    const hits = search("emerson", "self-reliance", { limit: 3 });
    expect(hits.length).toBeGreaterThan(0);
    for (const { passage } of hits) {
      expect(quotable(passage)).toBe(true);
      // No page: Gutenberg keeps the chapters, not the printed pagination.
      expect(passage.page).toBeNull();
      expect(cite(passage)).toMatch(/^.+ \(\d{4}\), .+$/);
    }
  });

  it("indexes the epigraph poems as verse, with their lines intact", () => {
    const hits = search("emerson", "delicate omens traced in air bard", {
      limit: 5,
    });
    const poem = hits.find(({ passage }) =>
      passage.text.includes("Delicate omens traced in air"),
    );
    expect(poem).toBeDefined();
    expect(poem!.passage.form).toBe("verse");
    expect(poem!.passage.text).toContain("\n");
    // Quoted, it keeps the breaks rather than reading as a sentence.
    const block = quoteBlock(poem!.passage);
    expect(block).toContain("> Delicate omens traced in air  ");
    expect(block).not.toContain("traced in air To the lone bard");
  });

  it("holds the two books of verse, as verse throughout", () => {
    for (const q of [
      "concord hymn shot heard round the world",
      "if the red slayer think he slays",
    ]) {
      const hits = search("emerson", q, { limit: 5 });
      const poem = hits.find(({ passage }) =>
        ["Poems", "May-Day and Other Pieces"].includes(passage.work),
      );
      expect(poem, q).toBeDefined();
      // A book of poems holds no prose: a couplet or a long-lined piece that
      // came through as a paragraph would be quoted as a sentence he wrote.
      expect(poem!.passage.form).toBe("verse");
      expect(poem!.passage.text).toContain("\n");
      expect(cite(poem!.passage)).toMatch(/^.+ \(18\d{2}\), .+$/);
    }
  });

  it("finds a poem by its title", () => {
    // How a reader asks for a poem: by name. The name is often nowhere in the
    // lines — Brahma says "Brahmin", never "Brahma" — so the heading has to be
    // searched too, and it has to be the poem's own heading and not the
    // subtitle under it, which once stood in its place.
    for (const [query, title] of [
      ["what were you reaching for in the poem Brahma?", "Brahma"],
      ["Concord Hymn", "Concord Hymn"],
      ["the Rhodora", "The Rhodora"],
    ]) {
      const hit = search("emerson", query, { limit: 3 })[0];
      expect(hit, query).toBeDefined();
      expect(hit.passage.section, query).toBe(title);
      expect(hit.passage.form, query).toBe("verse");
    }
  });

  it("keeps prose and verse apart", () => {
    const prose = search("emerson", "discussing the theory of the age", {
      limit: 1,
    });
    expect(prose[0].passage.form).toBe("prose");
    expect(prose[0].passage.text).not.toContain("\n");
  });
});
