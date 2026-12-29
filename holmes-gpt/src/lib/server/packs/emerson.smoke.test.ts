import { describe, expect, it } from "vitest";
import { cite, hasPassages, passageCount, quotable, search } from "./passages";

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

  it("leaves the epigraph poems out, so no verse is quoted as a sentence", () => {
    const hits = search("emerson", "delicate omens traced in air", { limit: 5 });
    for (const { passage } of hits) {
      expect(passage.text).not.toContain("Delicate omens traced in air");
    }
  });
});
