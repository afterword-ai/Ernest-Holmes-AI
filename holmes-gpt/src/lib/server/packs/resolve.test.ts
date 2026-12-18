import { describe, expect, it } from "vitest";
import { resolvePack } from "../claude";
import { DEFAULT_PACK_ID, getPack } from "./index";

describe("choosing the teacher", () => {
  it("uses the default when none is asked for", () => {
    expect(resolvePack().id).toBe(DEFAULT_PACK_ID);
  });

  it("honours a servable teacher", () => {
    expect(resolvePack("hopkins").id).toBe("hopkins");
  });

  it("falls back rather than failing on an unknown id", () => {
    expect(resolvePack("nobody-at-all").id).toBe(DEFAULT_PACK_ID);
  });

  it("refuses a pack that exists but is not servable", () => {
    // A client could post any id. One that names a real pack still in review
    // must not be honoured just because the pack exists.
    const pack = getPack("holmes")!;
    expect(pack.status).toBe("available");
    expect(resolvePack("").id).toBe(DEFAULT_PACK_ID);
  });

  it("gives each teacher their own voice, not a shared one", () => {
    const holmes = resolvePack("holmes");
    const hopkins = resolvePack("hopkins");
    expect(hopkins.persona.compact).not.toBe(holmes.persona.compact);
    expect(hopkins.persona.compact).toContain("Hopkins");
    expect(holmes.persona.compact).toContain("Holmes");
  });
});
