import { afterEach, describe, expect, it, vi } from "vitest";
import type { RequestEvent } from "@sveltejs/kit";

function visitor(ip: string): RequestEvent {
  return {
    request: new Request("http://localhost/api/chat", {
      headers: { "user-agent": "Mozilla/5.0" },
    }),
    getClientAddress: () => ip,
    locals: { sessionId: "s" },
  } as unknown as RequestEvent;
}

async function load(env: Record<string, string>) {
  vi.resetModules();
  vi.stubEnv("ANTHROPIC_API_KEY", "test-key");
  for (const [name, value] of Object.entries(env)) vi.stubEnv(name, value);
  return {
    ...(await import("./gate")),
    ...(await import("./security")),
  };
}

afterEach(() => vi.unstubAllEnvs());

describe("site-wide daily limits", () => {
  it("stops new addresses once the site's questions run out", async () => {
    const { admit } = await load({ SITE_REQUESTS_PER_DAY: "2" });
    expect(admit(visitor("10.0.0.1"))).not.toBeInstanceOf(Response);
    expect(admit(visitor("10.0.0.2"))).not.toBeInstanceOf(Response);
    const refused = admit(visitor("10.0.0.3"));
    expect(refused).toBeInstanceOf(Response);
    expect((refused as Response).status).toBe(429);
  });

  it("stops everyone once the site's tokens run out", async () => {
    const { admit, siteTokenLimiter, SITE } = await load({
      SITE_TOKENS_PER_DAY: "100",
    });
    siteTokenLimiter.add(SITE, 100);
    expect((admit(visitor("10.0.0.1")) as Response).status).toBe(429);
  });

  it("does not let a blocked visitor use up the site's share", async () => {
    const { admit, limits, siteRequestLimiter, SITE } = await load({});
    for (let i = 0; i < limits.requestsPer15Min + 20; i++) {
      admit(visitor("10.0.0.1"));
    }
    const { remaining } = siteRequestLimiter.peek(SITE);
    expect(remaining).toBe(1_000 - limits.requestsPer15Min);
  });

  it("falls back to the default when a setting is not a positive number", async () => {
    const { siteLimits } = await load({
      SITE_REQUESTS_PER_DAY: "0",
      SITE_TOKENS_PER_DAY: "lots",
    });
    expect(siteLimits).toEqual({
      requestsPerDay: 1_000,
      tokensPerDay: 2_000_000,
    });
  });
});
