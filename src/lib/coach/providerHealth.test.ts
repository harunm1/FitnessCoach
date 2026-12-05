// Checks the provider health memory (#222, D52): a provider that just failed with a rate
// limit, a server error, a timeout or a network drop is skipped for a cooldown window, so
// the next call goes to the other provider first instead of waiting on the failing one.
import { describe, expect, it, vi } from "vitest";
import { ProviderError, type ProviderEvent } from "./providers";
import {
  createProviderHealth,
  withHealthFallback,
  withHealthStreamFallback,
} from "./providerHealth";

const clock = () => {
  let t = 1_000_000;
  return { now: () => t, advance: (ms: number) => (t += ms) };
};

const failing = (provider: string, status?: number, timedOut = false) =>
  vi.fn(async () => {
    throw new ProviderError("down", provider, status, undefined, timedOut);
  });
const answering = (reply: string) => vi.fn(async () => ({ reply }));

describe("createProviderHealth", () => {
  it.each([
    ["429", 429, false],
    ["503", 503, false],
    ["a timeout", undefined, true],
    ["a network drop", undefined, false],
  ])(
    "cools a provider down after %s, for the window only",
    (_l, status, timedOut) => {
      const c = clock();
      const health = createProviderHealth({ cooldownMs: 60_000, now: c.now });
      health.fail(
        "Groq",
        new ProviderError("x", "Groq", status, undefined, timedOut),
      );
      expect(health.cooling("Groq")).toBe(true);
      expect(health.cooling("Gemini")).toBe(false);
      c.advance(60_001);
      expect(health.cooling("Groq")).toBe(false);
    },
  );

  it("does not cool down on a request error such as 400 or 401", () => {
    const health = createProviderHealth();
    health.fail("Groq", new ProviderError("x", "Groq", 401));
    health.fail("Groq", new ProviderError("x", "Groq", 400));
    expect(health.cooling("Groq")).toBe(false);
  });

  it("keeps a longer Retry-After as the window, capped at five minutes", () => {
    const c = clock();
    const health = createProviderHealth({ cooldownMs: 60_000, now: c.now });
    health.fail("Groq", new ProviderError("x", "Groq", 429, 120_000));
    c.advance(90_000);
    expect(health.cooling("Groq")).toBe(true);
    health.fail("Gemini", new ProviderError("x", "Gemini", 429, 3_600_000));
    c.advance(300_001);
    expect(health.cooling("Gemini")).toBe(false);
  });

  it("clears the cooldown when the provider answers", () => {
    const health = createProviderHealth();
    health.fail("Groq", new ProviderError("x", "Groq", 503));
    health.ok("Groq");
    expect(health.cooling("Groq")).toBe(false);
  });
});

describe("withHealthFallback", () => {
  it("tries the other provider on a 429 and remembers it, so the next call skips the failing one", async () => {
    const health = createProviderHealth();
    const groq = failing("Groq", 429);
    const gemini = answering("from gemini");
    const events: ProviderEvent[] = [];
    const chain = withHealthFallback(
      { name: "Groq", model: groq },
      { name: "Gemini", model: gemini },
      health,
      (e) => events.push(e),
    );
    expect(await chain("p")).toEqual({ reply: "from gemini" });
    expect(await chain("p")).toEqual({ reply: "from gemini" });
    expect(groq).toHaveBeenCalledTimes(1);
    expect(gemini).toHaveBeenCalledTimes(2);
    expect(events.map((e) => e.action)).toEqual(["fallback", "skipped"]);
  });

  it("falls back on a timeout and on a 5xx", async () => {
    for (const groq of [
      failing("Groq", undefined, true),
      failing("Groq", 502),
    ]) {
      const chain = withHealthFallback(
        { name: "Groq", model: groq },
        { name: "Gemini", model: answering("ok") },
        createProviderHealth(),
      );
      expect(await chain("p")).toEqual({ reply: "ok" });
    }
  });

  it("still tries the cooling provider second when the other one fails too", async () => {
    const health = createProviderHealth();
    health.fail("Groq", new ProviderError("x", "Groq", 503));
    const groq = answering("groq is back");
    const gemini = failing("Gemini", 500);
    const chain = withHealthFallback(
      { name: "Groq", model: groq },
      { name: "Gemini", model: gemini },
      health,
    );
    expect(await chain("p")).toEqual({ reply: "groq is back" });
    expect(gemini).toHaveBeenCalledTimes(1);
    expect(health.cooling("Groq")).toBe(false);
  });

  it("throws the second error when both providers are down, so the caller's last resort runs", async () => {
    const chain = withHealthFallback(
      { name: "Groq", model: failing("Groq", 429) },
      { name: "Gemini", model: failing("Gemini", 503) },
      createProviderHealth(),
    );
    await expect(chain("p")).rejects.toMatchObject({ provider: "Gemini" });
  });

  it("passes a non-provider error straight through without a fallback", async () => {
    const gemini = answering("unused");
    const chain = withHealthFallback(
      {
        name: "Groq",
        model: vi.fn(async () => {
          throw new Error("bad JSON");
        }),
      },
      { name: "Gemini", model: gemini },
      createProviderHealth(),
    );
    await expect(chain("p")).rejects.toThrow("bad JSON");
    expect(gemini).not.toHaveBeenCalled();
  });
});

async function collect(stream: AsyncIterable<string>): Promise<string> {
  let text = "";
  for await (const piece of stream) text += piece;
  return text;
}

describe("withHealthStreamFallback", () => {
  it("skips a cooling provider's stream and remembers a failure before any text", async () => {
    const health = createProviderHealth();
    let groqCalls = 0;
    const groq = async function* () {
      groqCalls++;
      throw new ProviderError("down", "Groq", 429);
      yield "";
    };
    const gemini = async function* () {
      yield "hi";
    };
    const chain = withHealthStreamFallback(
      { name: "Groq", stream: groq },
      { name: "Gemini", stream: gemini },
      health,
    );
    expect(await collect(chain([]))).toBe("hi");
    expect(await collect(chain([]))).toBe("hi");
    expect(groqCalls).toBe(1);
  });

  it("does not switch providers once text has been sent", async () => {
    const groq = async function* () {
      yield "half";
      throw new ProviderError("cut", "Groq", 503);
    };
    const gemini = vi.fn(async function* () {
      yield "other";
    });
    const chain = withHealthStreamFallback(
      { name: "Groq", stream: groq },
      { name: "Gemini", stream: gemini },
      createProviderHealth(),
    );
    await expect(collect(chain([]))).rejects.toThrow("cut");
    expect(gemini).not.toHaveBeenCalled();
  });
});
