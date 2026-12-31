import { describe, expect, it } from "vitest";
import {
  cite,
  hasPassages,
  packsDir,
  passageCount,
  quotable,
  search,
} from "./passages";

// The indexes are not in this repository: they are built in the private
// research repo and copied in by scripts/sync-packs.sh. A clone without them
// should still get a green test run, so everything that needs real passages is
// skipped rather than failed when they are absent.
const PACKS = ["holmes", "hopkins", "eddy"];
const havePacks = PACKS.every((id) => hasPassages(id));

if (!havePacks) {
  console.warn(
    `[packs] no indexes in ${packsDir()}; skipping retrieval tests. ` +
      `Run scripts/sync-packs.sh to run them.`,
  );
}

const withPacks = havePacks ? describe : describe.skip;

withPacks("passage index", () => {
  it("bundles an index for every pack with a corpus", () => {
    for (const id of ["holmes", "hopkins", "eddy"]) {
      expect(hasPassages(id)).toBe(true);
    }
    expect(passageCount("holmes")).toBeGreaterThan(3000);
    expect(passageCount("hopkins")).toBeGreaterThan(2000);
    expect(passageCount("eddy")).toBeGreaterThan(6000);
  });

  it("keeps Eddy's flat medical claims out of the quotable index", () => {
    // Dropping the "Fruitage" testimonials was not enough: her own chapters
    // dismiss drugs outright. Those passages are excluded when the index is
    // built, so the app can never show one as her words with a book and page.
    // See passages_excluded.jsonl in new-thought-research.
    const hits = search("eddy", "drugs medicine healing the sick", {
      limit: 200,
    });
    expect(
      hits.every(
        (h) =>
          !/drugs?\s+(do not|cannot|never)\s+(heal|cure)/i.test(h.passage.text),
      ),
    ).toBe(true);
  });

  it("finds Holmes on his own subject", () => {
    const hits = search("holmes", "the creative power of thought");
    expect(hits.length).toBeGreaterThan(0);
    expect(hits[0].passage.text.length).toBeGreaterThan(50);
  });

  it("finds Hopkins on hers, with a page", () => {
    const hits = search("hopkins", "faith and the word");
    expect(hits.length).toBeGreaterThan(0);
    expect(hits[0].passage.page).toBeGreaterThan(0);
  });

  it("finds Eddy on her own subject, on the printed page", () => {
    const hits = search("eddy", "the scientific statement of being");
    expect(hits.length).toBeGreaterThan(0);
    const sh = hits.find(
      (h) => h.passage.work === "Science and Health with Key to the Scriptures",
    );
    expect(sh?.passage.page).toBeGreaterThan(0);
    expect(sh?.passage.section).toBeTruthy();
  });

  it("cites Eddy's reprint by work alone, never with a borrowed page", () => {
    // Christian Healing is indexed from a modern reprint, whose pagination is
    // not the original's, so those passages carry no page at all.
    const hits = search("eddy", "christian healing sermon", {
      limit: 200,
    });
    const reprint = hits.filter(
      (h) => h.passage.work === "Christian Healing and Other Writings",
    );
    expect(reprint.length).toBeGreaterThan(0);
    expect(reprint.every((h) => h.passage.page === null)).toBe(true);
  });

  it("returns nothing for an empty or stopword-only query", () => {
    expect(search("holmes", "")).toEqual([]);
    expect(search("holmes", "the and of")).toEqual([]);
  });

  it("throws for a pack with no index rather than returning silence", () => {
    expect(() => search("nobody", "anything")).toThrow(/no passage index/i);
  });

  it("reports a pack with no index as having none", () => {
    expect(hasPassages("nobody")).toBe(false);
  });
});

withPacks("attribution", () => {
  it("excludes work the teacher did not write, by default", () => {
    // Hopkins only wrote the introduction to the 1894 Eleve book; its body is
    // indexed as "introduced" and must never be quoted as her words.
    const quotableHits = search(
      "hopkins",
      "spiritual law in the natural world",
      {
        limit: 200,
      },
    );
    expect(quotableHits.every((h) => quotable(h.passage))).toBe(true);
  });

  it("never signs Eleve's own chapters as Hopkins", () => {
    // The 1894 book's body is Eleve's. Her introduction sits on one page of
    // the scan and the body starts on the next kept one, and the boundary
    // between them was drawn a page too late until 2026-12-31: the opening of
    // Chapter I came out "signed", so four passages of his prose could be
    // quoted as hers with a book and a page. Searching his words and asserting
    // nothing quotable comes back is the check the test below should have
    // been — it looks only at hits already filtered to quotable, which the bug
    // passed.
    const hits = search(
      "hopkins",
      "universal presence of a creator life principle",
      { limit: 200, quotableOnly: false },
    );
    const eleve = hits.filter((h) =>
      /Universal Presence of a Creator|CHAPTER I\./i.test(h.passage.text),
    );
    expect(eleve.length).toBeGreaterThan(0); // his text is indexed at all
    expect(eleve.filter((h) => quotable(h.passage))).toEqual([]);
  });

  it("keeps the 1894 book's signed passages to her introduction alone", () => {
    const all = search(
      "hopkins",
      "spiritual law natural world introduction author",
      { limit: 400, quotableOnly: false },
    );
    const book = all.filter((h) =>
      h.passage.work.startsWith("Spiritual Law in the Natural World"),
    );
    const signed = book.filter((h) => quotable(h.passage));
    const introduced = book.filter((h) => !quotable(h.passage));
    expect(signed.length).toBeGreaterThan(0);
    expect(introduced.length).toBeGreaterThan(0);

    // Everything she signed is on one page, and it is before the body.
    const signedPages = new Set(signed.map((h) => h.passage.page));
    expect(signedPages.size).toBe(1);
    const firstBodyPage = Math.min(
      ...introduced.map((h) => h.passage.page ?? Infinity),
    );
    for (const page of signedPages) expect(page!).toBeLessThan(firstBodyPage);
  });

  it("can include them when asked explicitly", () => {
    const all = search("hopkins", "healing", {
      limit: 400,
      quotableOnly: false,
    });
    const introduced = all.filter((h) => !quotable(h.passage));
    expect(introduced.length).toBeGreaterThan(0);
  });

  it("marks every Holmes passage as his own words", () => {
    const hits = search("holmes", "mind", { limit: 50, quotableOnly: false });
    expect(hits.every((h) => quotable(h.passage))).toBe(true);
  });
});

withPacks("citations", () => {
  it("names the work and year", () => {
    const [hit] = search("holmes", "the creative power of thought");
    expect(cite(hit.passage)).toMatch(/\(\d{4}\)/);
  });

  it("gives Hopkins a page, because her scans carry one", () => {
    const [hit] = search("hopkins", "faith");
    expect(cite(hit.passage)).toMatch(/p\. \d+/);
  });

  it("omits a page for Holmes rather than inventing one", () => {
    // His scans have a contents list with page numbers but no running heads in
    // the body, so the index records no page at all. A wrong page would be
    // worse than none.
    const hits = search("holmes", "treatment", { limit: 20 });
    expect(hits.every((h) => h.passage.page === null)).toBe(true);
    expect(cite(hits[0].passage)).not.toMatch(/p\./);
  });
});
