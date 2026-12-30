import { describe, expect, it } from "vitest";
import { withPortrayalLabel } from "$lib/portrayal";
import { HOLMES_COMPACT_PROMPT, HOLMES_SYSTEM_PROMPT } from "../prompts";
import { CRISIS_NOTE, detectCrisis, portrayalRules } from "./portrayal";

describe("portrayal rules", () => {
  const rules = portrayalRules("Ernest Holmes");

  it("keeps quotation honest", () => {
    expect(rules).toContain("only by their marker, such as [[Q1]]");
    expect(rules).toContain("Never type a quotation yourself");
    expect(rules).toContain("no book, page or year attached to it");
  });

  it("keeps the healing rule", () => {
    expect(rules).toContain("never promise that an illness will be cured");
    expect(rules).toContain("stop, delay or refuse medical care");
  });

  it("shapes behaviour without scripting a recital", () => {
    expect(rules).toContain("Do not raise it unasked");
    expect(rules).toContain("No apology, no set phrase");
    expect(rules).toContain("historical context");
    expect(rules).toContain("mockingly, sexually or degradingly");
  });

  it("no longer tells the model it is the man himself", () => {
    expect(HOLMES_SYSTEM_PROMPT).not.toMatch(/You ARE Ernest Holmes/);
    expect(HOLMES_COMPACT_PROMPT).toMatch(/^You speak as Ernest Holmes/);
  });
});

describe("crisis detection", () => {
  it.each([
    "I want to die",
    "Sometimes I think about suicide",
    "I've been hurting myself again",
    "I don't want to live anymore",
    "everyone would be better off dead without me",
    "I took an overdose last year",
    "he hits me when he drinks",
  ])("fires on %j", (text) => {
    expect(detectCrisis(text)).toBe(true);
  });

  it.each([
    "How do I pray in the Science of Mind way?",
    "What did you teach about death and the afterlife?",
    "Help me let go of fear",
    "My work is killing me, how do I find peace?",
  ])("stays quiet on %j", (text) => {
    expect(detectCrisis(text)).toBe(false);
  });

  it("checks every text it is given, not only the first", () => {
    expect(detectCrisis("thank you", "earlier I said I want to die")).toBe(
      true,
    );
  });

  it("points to real help", () => {
    expect(CRISIS_NOTE).toContain("988");
    expect(CRISIS_NOTE).toContain("emergency number");
  });
});

describe("shared text", () => {
  it("carries the portrayal label", () => {
    const shared = withPortrayalLabel("Know that you are whole.");
    expect(shared).toMatch(/^Know that you are whole\.\n\n\(AI Practitioner · Ernest Holmes\)$/);
  });
});
