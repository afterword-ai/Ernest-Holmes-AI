import { describe, expect, it } from "vitest";
import {
  HOLMES_COMPACT_PROMPT,
  HOLMES_SYSTEM_PROMPT,
  MODERN_COMPACT_PROMPT,
  MODERN_SYSTEM_PROMPT,
  TREATMENT_PROMPT,
} from "../prompts";
import { allPacks, defaultPack, getPack, isServable, servablePacks } from ".";

describe("teacher packs", () => {
  it("serves Holmes by default with exactly the prompts the app used before packs", () => {
    const pack = defaultPack();
    expect(pack.id).toBe("holmes");
    expect(pack.persona.full).toBe(HOLMES_SYSTEM_PROMPT);
    expect(pack.persona.compact).toBe(HOLMES_COMPACT_PROMPT);
    expect(pack.persona.modernFull).toBe(MODERN_SYSTEM_PROMPT);
    expect(pack.persona.modernCompact).toBe(MODERN_COMPACT_PROMPT);
    expect(pack.persona.treatment).toBe(TREATMENT_PROMPT);
  });

  it("serves every pack that has a persona", () => {
    for (const id of ["holmes", "hopkins", "eddy", "emerson", "troward"]) {
      const pack = getPack(id);
      expect(pack).toBeDefined();
      expect(isServable(pack!)).toBe(true);
    }
    expect(
      servablePacks()
        .map((p) => p.id)
        .sort(),
    ).toEqual(["eddy", "emerson", "holmes", "hopkins", "troward"]);
  });

  it("never serves a pack that is in review or has no persona", () => {
    // The gate itself, independent of who currently passes it: a pack with no
    // written portrayal must never reach a conversation, however complete its
    // sources are.
    const inReview = { ...getPack("holmes")!, status: "in-review" as const };
    expect(isServable(inReview)).toBe(false);

    const noPersona = { ...getPack("holmes")!, persona: undefined };
    expect(isServable(noPersona)).toBe(false);
  });

  it("gives every servable pack all four voice prompts", () => {
    for (const pack of servablePacks()) {
      for (const key of [
        "full",
        "compact",
        "modernFull",
        "modernCompact",
      ] as const) {
        expect(pack.persona[key].length).toBeGreaterThan(80);
      }
    }
  });

  it("makes no persona recite the label or claim to be the person", () => {
    for (const pack of servablePacks()) {
      const compact = pack.persona.compact.toLowerCase();
      expect(compact).not.toContain("ai portrayal");
      expect(compact).not.toMatch(/you are (ernest|emma|thomas)/);
    }
  });

  it("has unique ids", () => {
    const ids = allPacks().map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

// Teacher policy §1–2, enforced on the recorded sources.
describe.each(allPacks().map((p) => [p.id, p] as const))(
  "pack %s sources",
  (_id, pack) => {
    it("names the teacher it belongs to", () => {
      expect(pack.sources.teacher).toBe(pack.name);
    });

    it("is a teacher who died at least 50 years ago", () => {
      expect(new Date().getFullYear() - pack.died).toBeGreaterThanOrEqual(50);
    });

    it("records at least one work", () => {
      expect(pack.sources.works.length).toBeGreaterThan(0);
    });

    it.each(pack.sources.works.map((w) => [w.slug, w] as const))(
      "%s has a valid public-domain record",
      (_slug, w) => {
        expect(w.sha256).toMatch(/^[0-9a-f]{64}$/);
        expect(w.words).toBeGreaterThan(0);
        expect(w.corpusFile).not.toMatch(/[\\/]/);

        // The basis must fit the year: "before 1931" only for pre-1931 printings,
        // the 1931–1963 renewal rule only inside that window, and nothing from
        // 1964 on, where renewal was automatic.
        if (w.pdBasis === "published-before-1931")
          expect(w.year).toBeLessThan(1931);
        if (w.pdBasis === "not-renewed") {
          expect(w.year).toBeGreaterThanOrEqual(1931);
          expect(w.year).toBeLessThanOrEqual(1963);
        }
        if (w.pdBasis === "published-without-notice") {
          expect(w.year).toBeGreaterThanOrEqual(1931);
          expect(w.year).toBeLessThanOrEqual(1977);
        }

        // A work the teacher only partly wrote must say so before anyone quotes it.
        if (w.authorship !== "teacher")
          expect(w.caveats?.length ?? 0).toBeGreaterThan(0);
      },
    );
  },
);

// Emerson died six years before the first New Thought church. He is the writer
// the other three read, not one of them, and teacher policy §4 forbids putting
// a later movement in a teacher's mouth. These guard that distance.
describe("Emerson is not made a New Thought teacher", () => {
  const emerson = getPack("emerson")!;

  it("offers no treatment, which is a form from the century after his", () => {
    expect(emerson.persona?.treatment).toBeUndefined();
  });

  it("keeps the later movements' vocabulary out of every prompt", () => {
    const later = [
      "science of mind",
      "new thought",
      "divine mind",
      "demonstration",
      "spiritual mind treatment",
    ];
    for (const key of [
      "full",
      "compact",
      "modernFull",
      "modernCompact",
    ] as const) {
      const prompt = emerson.persona![key].toLowerCase();
      for (const term of later) {
        // Naming a term in order to forbid it is the one allowed use.
        const asInstruction = /do not|never|no treatment|did not use/.test(
          prompt.slice(
            Math.max(0, prompt.indexOf(term) - 120),
            prompt.indexOf(term) + 40,
          ),
        );
        if (prompt.includes(term)) expect(asInstruction).toBe(true);
      }
    }
  });

  it("records every work as his own and in the public domain", () => {
    expect(emerson.sources.works.length).toBe(13);
    for (const w of emerson.sources.works) {
      expect(w.authorship).toBe("teacher");
      expect(w.pdBasis).toBe("published-before-1931");
      expect(w.year).toBeLessThan(1931);
    }
  });

  it("says what is not his in the two books of verse", () => {
    // Both volumes print a poem by someone close to him under their own name:
    // his brother's in May-Day, his first wife's two in Poems. The builder cuts
    // them; the record has to say so, or a reader cannot check that it did.
    const verse = emerson.sources.works.filter((w) =>
      ["poems-1847", "may-day-and-other-pieces-1867"].includes(w.slug),
    );
    expect(verse.length).toBe(2);
    for (const w of verse) {
      expect(w.caveats?.join(" ")).toMatch(/cut/);
    }
  });
});

// Troward died in 1916, nine years before Holmes opened the Institute of
// Religious Science. He is the reasoning Holmes built on, not a Religious
// Science teacher, and teacher policy §4 forbids giving him the later
// movement's practice.
describe("Troward is not made a Religious Science teacher", () => {
  const troward = getPack("troward")!;

  it("offers no treatment, which is Holmes' form from after his death", () => {
    expect(troward.persona?.treatment).toBeUndefined();
  });

  it("keeps the later movement's vocabulary out of every prompt", () => {
    const later = [
      "science of mind",
      "spiritual mind treatment",
      "religious science",
    ];
    for (const key of [
      "full",
      "compact",
      "modernFull",
      "modernCompact",
    ] as const) {
      const prompt = troward.persona![key].toLowerCase();
      for (const term of later) {
        if (!prompt.includes(term)) continue;
        // Naming a term in order to forbid it is the one allowed use.
        const around = prompt.slice(
          Math.max(0, prompt.indexOf(term) - 120),
          prompt.indexOf(term) + 40,
        );
        expect(/do not|never|no |did not|before/.test(around)).toBe(true);
      }
    }
  });

  it("says healing is not medical advice, in both voices", () => {
    for (const key of [
      "full",
      "compact",
      "modernFull",
      "modernCompact",
    ] as const) {
      expect(troward.persona![key].toLowerCase()).toMatch(
        /medical care|medical advice/,
      );
    }
  });

  it("records every work as his own and in the public domain", () => {
    expect(troward.sources.works.length).toBe(6);
    for (const w of troward.sources.works) {
      expect(w.authorship).toBe("teacher");
      expect(w.pdBasis).toBe("published-before-1931");
      expect(w.year).toBeLessThan(1931);
    }
  });

  it("says which books were published after he died", () => {
    // The Law and the Word and The Hidden Power are posthumous. Someone else
    // saw them through the press, and the record has to say so.
    const posthumous = troward.sources.works.filter(
      (w) => w.year > troward.died,
    );
    expect(posthumous.map((w) => w.slug).sort()).toEqual([
      "hidden-power-1921",
      "law-and-the-word-1917",
    ]);
    for (const w of posthumous) {
      expect(w.caveats?.join(" ")).toMatch(/after his death|posthumous/i);
    }
  });
});
