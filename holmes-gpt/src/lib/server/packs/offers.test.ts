import { describe, expect, it } from "vitest";
import { getPack, servablePacks } from "./index";
import { hasAuthoredLibrary, LIBRARY_PACK_ID } from "../knowledge";

/**
 * What a teacher offers besides conversation.
 *
 * Before this, every teacher showed Reflections and Treatment. The reflections
 * are authored paraphrase in Ernest Holmes' idiom, and `streamTreatment` read
 * `defaultPack()` rather than the chosen one, so Hopkins and Eddy both
 * composed in his Science of Mind form under their own names.
 */
describe("what each teacher offers", () => {
  it("keeps the authored library with the teacher whose idiom it is", () => {
    expect(hasAuthoredLibrary(LIBRARY_PACK_ID)).toBe(true);
    expect(hasAuthoredLibrary("hopkins")).toBe(false);
    expect(hasAuthoredLibrary("eddy")).toBe(false);
    expect(hasAuthoredLibrary(undefined)).toBe(false);
  });

  it("gives Holmes and Hopkins their own treatment forms", () => {
    const holmes = getPack("holmes")!;
    const hopkins = getPack("hopkins")!;
    expect(holmes.persona?.treatment).toBeDefined();
    expect(hopkins.persona?.treatment).toBeDefined();
    expect(hopkins.persona!.treatment).not.toBe(holmes.persona!.treatment);
  });

  it("offers no treatment for a teacher whose tradition has none", () => {
    // Mary Baker Eddy's pack carries no treatment, and Christian Science
    // rejects the Science of Mind form. Nothing may substitute one for her.
    expect(getPack("eddy")?.persona?.treatment).toBeUndefined();
  });

  it("never lets a missing treatment fall back to another teacher's", () => {
    const forms = servablePacks()
      .map((pack) => pack.persona.treatment)
      .filter((form): form is string => form !== undefined);
    expect(new Set(forms).size).toBe(forms.length);
  });
});
