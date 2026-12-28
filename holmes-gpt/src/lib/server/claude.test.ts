import { describe, expect, it, vi } from "vitest";

// No $env module to mock in SvelteKit 3; the key comes from process.env.
vi.stubEnv("ANTHROPIC_API_KEY", "");

const { sanitizeHistory, describeError, toUsage, ModelRefusal } =
  await import("./claude");
const { default: Anthropic } = await import("@anthropic-ai/sdk");

describe("sanitizeHistory", () => {
  it("ignores anything that is not an array of valid turns", () => {
    expect(sanitizeHistory(undefined)).toEqual([]);
    expect(sanitizeHistory("hi")).toEqual([]);
    expect(
      sanitizeHistory([
        null,
        3,
        { role: "system", content: "x" },
        { role: "user" },
      ]),
    ).toEqual([]);
  });

  it("keeps well-formed alternating turns", () => {
    const turns = [
      { role: "user", content: "q1" },
      { role: "assistant", content: "a1" },
    ];
    expect(sanitizeHistory(turns)).toEqual(turns);
  });

  it("starts on a user turn and ends on an assistant turn", () => {
    const out = sanitizeHistory([
      { role: "assistant", content: "orphan" },
      { role: "user", content: "q" },
      { role: "assistant", content: "a" },
      { role: "user", content: "unanswered" },
    ]);
    expect(out).toEqual([
      { role: "user", content: "q" },
      { role: "assistant", content: "a" },
    ]);
  });

  it("merges consecutive same-role turns", () => {
    const out = sanitizeHistory([
      { role: "user", content: "one" },
      { role: "user", content: "two" },
      { role: "assistant", content: "ok" },
    ]);
    expect(out).toHaveLength(2);
    expect(out[0].content).toBe("one\n\ntwo");
  });

  it("caps turns and length", () => {
    const many = Array.from({ length: 20 }, (_, i) => ({
      role: i % 2 === 0 ? "user" : "assistant",
      content: "x".repeat(5000),
    }));
    const out = sanitizeHistory(many);
    expect(out.length).toBeLessThanOrEqual(6);
    expect(out.every((m) => m.content.length <= 2000)).toBe(true);
    expect(out[0].role).toBe("user");
  });
});

describe("removeDashes", () => {
  it("replaces em and en dashes", async () => {
    const { removeDashes } = await import("./claude");
    expect(removeDashes("Faith — the root of all")).toBe(
      "Faith, the root of all",
    );
    expect(removeDashes("pages 3–5")).toBe("pages 3 to 5");
    expect(removeDashes("wait—what")).toBe("wait, what");
    expect(removeDashes("plain text, with commas.")).toBe(
      "plain text, with commas.",
    );
  });
});

describe("describeError", () => {
  const apiError = (status: number, message: string) =>
    Anthropic.APIError.generate(
      status,
      { type: "error", error: { type: "invalid_request_error", message } },
      undefined,
      new Headers(),
    );

  it("treats a spent usage limit as the service being unavailable", () => {
    const out = describeError(
      apiError(
        400,
        "You have reached your specified API usage limits. You will regain access on 2027-01-01 at 00:00 UTC.",
      ),
    );
    expect(out).toEqual({
      status: 503,
      message:
        "The assistant is not available right now. Please try again later.",
      fallback: true,
    });
  });

  it("treats a low credit balance as the service being unavailable", () => {
    const out = describeError(
      apiError(
        400,
        "Your credit balance is too low to access the Anthropic API.",
      ),
    );
    expect(out.status).toBe(503);
    expect(out.fallback).toBe(true);
  });

  it("asks for a rephrase when the model declines", () => {
    const out = describeError(new ModelRefusal());
    expect(out.status).toBe(400);
    expect(out.message).toMatch(/rephrase/);
  });

  it("still asks for a rephrase on other bad requests", () => {
    const out = describeError(
      apiError(400, "messages: text content blocks must be non-empty"),
    );
    expect(out.status).toBe(400);
    expect(out.message).toMatch(/rephrase/);
  });
});

describe("toUsage", () => {
  const usage = {
    input_tokens: 1_000_000,
    output_tokens: 1_000_000,
    cache_creation_input_tokens: 1_000_000,
    cache_read_input_tokens: 1_000_000,
  };

  it("counts cached prompt tokens and prices them at the cache rates", () => {
    const out = toUsage(usage, "claude-haiku-5-5");
    expect(out.inputTokens).toBe(3_000_000);
    expect(out.outputTokens).toBe(1_000_000);
    expect(out.cost).toBeCloseTo(0.1 + 0.125 + 0.01 + 0.5);
  });

  it("prices a rollback to Haiku 4.5 at its own rates", () => {
    const out = toUsage(
      { input_tokens: 1_000_000, output_tokens: 1_000_000 },
      "claude-haiku-4-5",
    );
    expect(out.cost).toBeCloseTo(6);
  });
});
