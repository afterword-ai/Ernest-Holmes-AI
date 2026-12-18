import { describe, expect, it } from "vitest";
import { cite, hasPassages, passageCount, quotable, search } from "./passages";

describe("passage index", () => {
  it("bundles an index for both packs", () => {
    expect(hasPassages("holmes")).toBe(true);
    expect(hasPassages("hopkins")).toBe(true);
    expect(passageCount("holmes")).toBeGreaterThan(3000);
    expect(passageCount("hopkins")).toBeGreaterThan(2000);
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

  it("returns nothing for an empty or stopword-only query", () => {
    expect(search("holmes", "")).toEqual([]);
    expect(search("holmes", "the and of")).toEqual([]);
  });

  it("throws for a pack with no index rather than returning silence", () => {
    expect(() => search("nobody", "anything")).toThrow(/no passage index/i);
  });
});

describe("attribution", () => {
  it("excludes work the teacher did not write, by default", () => {
    // Hopkins only wrote the introduction to the 1894 Eleve book; its body is
    // indexed as "introduced" and must never be quoted as her words.
    const quotableHits = search("hopkins", "spiritual law in the natural world", {
      limit: 200,
    });
    expect(quotableHits.every((h) => quotable(h.passage))).toBe(true);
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

describe("citations", () => {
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
