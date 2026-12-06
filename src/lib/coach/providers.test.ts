// The provider adapters with fetch mocked, so CI needs no key and no network.
import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import { generatePlan } from "./generatePlan";
import {
  coachModel,
  coachChatModel,
  GEMINI_MODEL,
  geminiChatModel,
  geminiModel,
  GROQ_MODEL,
  groqModel,
  groqChatModel,
  ProviderError,
  type ProviderEvent,
  retryAfterMs,
  TRUNCATION_NOTE,
  withFallback,
  withRetry,
} from "./providers";
import type { CategorisedExercise } from "./verify";
import { sharedProviderHealth } from "./providerHealth";

// The shared health memory (D52) lives for the whole file; each test starts with none.
beforeEach(() => sharedProviderHealth.reset());

const KEY = "test-key-not-real";
const plan = { name: "P", days: [] };

function mockFetch(status: number, body: unknown) {
  const fn = vi.fn(async () => new Response(JSON.stringify(body), { status }));
  vi.stubGlobal("fetch", fn);
  return fn;
}

const groqReply = (content: unknown) => ({
  choices: [{ message: { content } }],
});
const geminiReply = (parts: { text: string; thought?: boolean }[]) => ({
  candidates: [{ content: { parts } }],
});

// The URL, headers and parsed body of the first call to the mocked fetch.
function sent(fn: ReturnType<typeof mockFetch>) {
  const [url, init] = fn.mock.calls[0] as unknown as [string, RequestInit];
  return {
    url,
    headers: init.headers as Record<string, string>,
    body: JSON.parse(init.body as string),
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("groqModel address", () => {
  it("calls the address in COACH_GROQ_URL when it is set (the browser tests' stub, D40)", async () => {
    vi.stubEnv("VERCEL", "");
    vi.stubEnv("COACH_GROQ_URL", "http://127.0.0.1:18028/chat/completions");
    const fetchMock = mockFetch(200, groqReply(JSON.stringify(plan)));
    await groqModel(KEY)("Build a plan as JSON");
    expect(sent(fetchMock).url).toBe("http://127.0.0.1:18028/chat/completions");
  });

  it("ignores COACH_GROQ_URL on Vercel, so the key never goes to another address", async () => {
    vi.stubEnv("VERCEL", "1");
    vi.stubEnv("COACH_GROQ_URL", "http://127.0.0.1:18028/chat/completions");
    const fetchMock = mockFetch(200, groqReply(JSON.stringify(plan)));
    await groqModel(KEY)("Build a plan as JSON");
    expect(sent(fetchMock).url).toBe(
      "https://api.groq.com/openai/v1/chat/completions",
    );
  });

  it("calls Groq when COACH_GROQ_URL is empty", async () => {
    vi.stubEnv("COACH_GROQ_URL", "");
    const fetchMock = mockFetch(200, groqReply(JSON.stringify(plan)));
    await groqModel(KEY)("Build a plan as JSON");
    expect(sent(fetchMock).url).toBe(
      "https://api.groq.com/openai/v1/chat/completions",
    );
  });
});

describe("groqModel", () => {
  it("sends the prompt in JSON mode with the key and returns the parsed plan", async () => {
    const fetchMock = mockFetch(200, groqReply(JSON.stringify(plan)));
    await expect(groqModel(KEY)("Build a plan as JSON")).resolves.toEqual(plan);
    const req = sent(fetchMock);
    expect(req.url).toBe("https://api.groq.com/openai/v1/chat/completions");
    expect(req.headers.Authorization).toBe(`Bearer ${KEY}`);
    expect(req.body).toMatchObject({
      model: GROQ_MODEL,
      response_format: { type: "json_object" },
      messages: [{ role: "user", content: "Build a plan as JSON" }],
    });
  });

  it("throws on an HTTP error without putting the key in the message", async () => {
    mockFetch(429, { error: "rate limited" });
    const err = await groqModel(KEY)("x").catch((e: Error) => e);
    expect(err).toBeInstanceOf(Error);
    expect((err as Error).message).toBe("Groq returned HTTP 429");
    expect((err as Error).message).not.toContain(KEY);
  });

  it("throws when the reply is not JSON or is missing", async () => {
    mockFetch(200, groqReply("Sure! Here is your plan"));
    await expect(groqModel(KEY)("x")).rejects.toThrow("not valid JSON");
    mockFetch(200, { choices: [] });
    await expect(groqModel(KEY)("x")).rejects.toThrow("no text");
  });
});

describe("geminiModel", () => {
  it("sends the prompt with a JSON response type and returns the parsed plan", async () => {
    const fetchMock = mockFetch(
      200,
      geminiReply([{ text: JSON.stringify(plan) }]),
    );
    await expect(geminiModel(KEY)("Build a plan as JSON")).resolves.toEqual(
      plan,
    );
    const req = sent(fetchMock);
    expect(req.url).toBe(
      `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`,
    );
    expect(req.headers["x-goog-api-key"]).toBe(KEY);
    expect(req.body).toMatchObject({
      contents: [{ role: "user", parts: [{ text: "Build a plan as JSON" }] }],
      generationConfig: { responseMimeType: "application/json" },
    });
  });

  it("skips a thought part and parses the answer", async () => {
    mockFetch(
      200,
      geminiReply([
        { text: "thinking...", thought: true },
        { text: JSON.stringify(plan) },
      ]),
    );
    await expect(geminiModel(KEY)("x")).resolves.toEqual(plan);
  });

  it("throws on an HTTP error", async () => {
    mockFetch(503, {});
    await expect(geminiModel(KEY)("x")).rejects.toThrow(
      "Gemini returned HTTP 503",
    );
  });
});

describe("exercise coach chat providers", () => {
  const messages = [
    { role: "system" as const, content: "Ground replies in exercise cues." },
    { role: "user" as const, content: "How should I hold the dumbbells?" },
  ];

  it("sends plain-text chat messages to Groq", async () => {
    const fetchMock = mockFetch(200, groqReply("Keep wrists neutral."));

    await expect(groqChatModel(KEY)(messages)).resolves.toBe(
      "Keep wrists neutral.",
    );
    expect(sent(fetchMock)).toMatchObject({
      url: "https://api.groq.com/openai/v1/chat/completions",
      headers: { Authorization: `Bearer ${KEY}` },
      body: {
        model: GROQ_MODEL,
        messages,
        temperature: 0.3,
        max_tokens: 600,
        reasoning_effort: "low",
      },
    });
    expect(sent(fetchMock).body.response_format).toBeUndefined();
  });

  it("marks a plain Groq chat reply that stopped at the token limit", async () => {
    mockFetch(200, {
      choices: [{ message: { content: "Stop the" }, finish_reason: "length" }],
    });
    await expect(groqChatModel(KEY)(messages)).resolves.toBe(
      `Stop the${TRUNCATION_NOTE}`,
    );
  });

  it("marks a plain reply that a provider stopped for a reason other than a normal stop (#287)", async () => {
    mockFetch(200, {
      choices: [
        {
          message: { content: "Nutrition questions are outside my" },
          finish_reason: "content_filter",
        },
      ],
    });
    await expect(groqChatModel(KEY)(messages)).resolves.toBe(
      `Nutrition questions are outside my${TRUNCATION_NOTE}`,
    );
    mockFetch(200, {
      candidates: [
        {
          content: { parts: [{ text: "Nutrition questions are outside my" }] },
          finishReason: "SAFETY",
        },
      ],
    });
    await expect(geminiChatModel(KEY)(messages)).resolves.toBe(
      `Nutrition questions are outside my${TRUNCATION_NOTE}`,
    );
  });

  it("adds no note to a plain reply that finished normally", async () => {
    mockFetch(200, {
      choices: [{ message: { content: "Done." }, finish_reason: "stop" }],
    });
    await expect(groqChatModel(KEY)(messages)).resolves.toBe("Done.");
    mockFetch(200, {
      candidates: [
        { content: { parts: [{ text: "Done." }] }, finishReason: "STOP" },
      ],
    });
    await expect(geminiChatModel(KEY)(messages)).resolves.toBe("Done.");
  });

  it("marks a plain Gemini chat reply that hit MAX_TOKENS", async () => {
    mockFetch(200, {
      candidates: [
        {
          content: { parts: [{ text: "Keep your" }] },
          finishReason: "MAX_TOKENS",
        },
      ],
    });
    await expect(geminiChatModel(KEY)(messages)).resolves.toBe(
      `Keep your${TRUNCATION_NOTE}`,
    );
  });

  it("sends the system instruction and chat history in Gemini format", async () => {
    const fetchMock = mockFetch(
      200,
      geminiReply([{ text: "Use a neutral wrist." }]),
    );

    await expect(geminiChatModel(KEY)(messages)).resolves.toBe(
      "Use a neutral wrist.",
    );
    expect(sent(fetchMock)).toMatchObject({
      url: `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`,
      headers: { "x-goog-api-key": KEY },
      body: {
        systemInstruction: {
          parts: [{ text: "Ground replies in exercise cues." }],
        },
        contents: [
          {
            role: "user",
            parts: [{ text: "How should I hold the dumbbells?" }],
          },
        ],
      },
    });
  });

  it("joins every Gemini text part and skips thought parts in a chat reply", async () => {
    mockFetch(
      200,
      geminiReply([
        { text: "thinking...", thought: true },
        { text: "Keep your wrists " },
        { text: "neutral." },
      ]),
    );

    await expect(geminiChatModel(KEY)(messages)).resolves.toBe(
      "Keep your wrists neutral.",
    );
  });

  it("uses COACH_PROVIDER and requires its API key", async () => {
    const fetchMock = mockFetch(200, groqReply("Breathe steadily."));
    await expect(coachChatModel({ GROQ_API_KEY: KEY })(messages)).resolves.toBe(
      "Breathe steadily.",
    );
    expect(sent(fetchMock).url).toContain("api.groq.com");
    expect(() => coachChatModel({})).toThrow("GROQ_API_KEY is not set");
  });
});

describe("coachModel", () => {
  it("uses Groq by default and Gemini when COACH_PROVIDER says so", async () => {
    const fetchMock = mockFetch(200, groqReply("{}"));
    await coachModel({ GROQ_API_KEY: KEY })("x");
    expect(sent(fetchMock).url).toContain("api.groq.com");

    const geminiFetch = mockFetch(200, geminiReply([{ text: "{}" }]));
    await coachModel({ COACH_PROVIDER: "Gemini", GEMINI_API_KEY: KEY })("x");
    expect(sent(geminiFetch).url).toContain(
      "generativelanguage.googleapis.com",
    );
  });

  it("reports which provider and model served the reply (#41)", async () => {
    mockFetch(200, groqReply("{}"));
    const events: ProviderEvent[] = [];
    await coachModel(
      { GROQ_API_KEY: KEY, GROQ_MODEL: "openai/gpt-oss-20b" },
      { onEvent: (e) => events.push(e) },
    )("x");
    expect(events).toEqual([
      { provider: "Groq", action: "served", model: "openai/gpt-oss-20b" },
    ]);
  });

  it("names the missing key and rejects an unknown provider", () => {
    expect(() => coachModel({})).toThrow("GROQ_API_KEY is not set");
    expect(() => coachModel({ COACH_PROVIDER: "gemini" })).toThrow(
      "GEMINI_API_KEY is not set",
    );
    expect(() =>
      coachModel({ COACH_PROVIDER: "openai", GROQ_API_KEY: KEY }),
    ).toThrow("must be groq or gemini");
  });
});

describe("generatePlan with a provider", () => {
  it("falls back to the rule-based plan when the provider keeps failing", async () => {
    const fetchMock = mockFetch(500, {});
    const library: CategorisedExercise[] = [
      {
        id: "pushup",
        category: "strength",
        equipment: "body only",
        primaryMuscles: ["chest"],
        secondaryMuscles: [],
      },
      {
        id: "squat",
        category: "strength",
        equipment: "body only",
        primaryMuscles: ["quadriceps"],
        secondaryMuscles: [],
      },
    ];
    const result = await generatePlan(
      groqModel(KEY),
      { daysPerWeek: 1, equipment: [], avoidMuscles: [] },
      library,
    );
    expect(result.source).toBe("DEFAULT");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});

// One response per call, in order; headers allow a Retry-After.
function queueFetch(
  ...responses: { status: number; body: unknown; headers?: HeadersInit }[]
) {
  const fn = vi.fn<typeof fetch>();
  for (const r of responses) {
    fn.mockResolvedValueOnce(
      new Response(JSON.stringify(r.body), {
        status: r.status,
        headers: r.headers,
      }),
    );
  }
  vi.stubGlobal("fetch", fn);
  return fn;
}

const noSleep = vi.fn<(ms: number) => Promise<void>>(async () => {});

describe("withRetry", () => {
  it("waits the Retry-After a 429 asks for, then succeeds", async () => {
    const fetchMock = queueFetch(
      { status: 429, body: {}, headers: { "retry-after": "2" } },
      { status: 200, body: groqReply("{}") },
    );
    const sleep = vi.fn<(ms: number) => Promise<void>>(async () => {});
    await expect(withRetry(groqModel(KEY), { sleep })("x")).resolves.toEqual(
      {},
    );
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(sleep).toHaveBeenCalledWith(2000);
  });

  it("reads Gemini's retryDelay from the error body", async () => {
    queueFetch(
      {
        status: 429,
        body: { error: { details: [{ retryDelay: "3s" }] } },
      },
      { status: 200, body: geminiReply([{ text: "{}" }]) },
    );
    const sleep = vi.fn<(ms: number) => Promise<void>>(async () => {});
    await withRetry(geminiModel(KEY), { sleep })("x");
    expect(sleep).toHaveBeenCalledWith(3000);
  });

  it("reads Groq's x-ratelimit-reset-tokens and skips the wait when it is long", async () => {
    expect(
      retryAfterMs(
        new Response("", { headers: { "x-ratelimit-reset-tokens": "7m12s" } }),
        "",
      ),
    ).toBe(432_000);
    expect(
      retryAfterMs(
        new Response("", { headers: { "x-ratelimit-reset-tokens": "4.5s" } }),
        "",
      ),
    ).toBe(4_500);
    const fetchMock = queueFetch({
      status: 429,
      body: {},
      headers: { "x-ratelimit-reset-tokens": "54.5s" },
    });
    await expect(
      withRetry(groqModel(KEY), { sleep: noSleep })("x"),
    ).rejects.toThrow("HTTP 429");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("backs off on a 503 and gives up after two retries", async () => {
    const fetchMock = queueFetch(
      { status: 503, body: {} },
      { status: 503, body: {} },
      { status: 503, body: {} },
    );
    const sleep = vi.fn<(ms: number) => Promise<void>>(async () => {});
    await expect(
      withRetry(geminiModel(KEY), { sleep })("x"),
    ).rejects.toBeInstanceOf(ProviderError);
    expect(fetchMock).toHaveBeenCalledTimes(3);
    const [first, second] = sleep.mock.calls.map((c) => c[0] as number);
    expect(first).toBeGreaterThanOrEqual(500);
    expect(first).toBeLessThanOrEqual(1000);
    expect(second).toBeGreaterThanOrEqual(1000);
    expect(second).toBeLessThanOrEqual(2000);
  });

  it("does not retry a 400, or wait out a Retry-After longer than the cap", async () => {
    let fetchMock = queueFetch({ status: 400, body: {} });
    await expect(
      withRetry(groqModel(KEY), { sleep: noSleep })("x"),
    ).rejects.toThrow("HTTP 400");
    expect(fetchMock).toHaveBeenCalledTimes(1);

    fetchMock = queueFetch({
      status: 429,
      body: {},
      headers: { "retry-after": "45" },
    });
    await expect(
      withRetry(groqModel(KEY), { sleep: noSleep })("x"),
    ).rejects.toThrow("HTTP 429");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("does not retry a timeout on the same provider", async () => {
    const fetchMock = vi.fn(async () => {
      throw new DOMException("timed out", "TimeoutError");
    });
    vi.stubGlobal("fetch", fetchMock);
    const err = await withRetry(groqModel(KEY), { sleep: noSleep })("x").catch(
      (e: unknown) => e,
    );
    expect(err).toBeInstanceOf(ProviderError);
    expect((err as ProviderError).timedOut).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("does not retry a reply that is not JSON; that is generatePlan's job", async () => {
    const fetchMock = queueFetch({ status: 200, body: groqReply("not json") });
    await expect(
      withRetry(groqModel(KEY), { sleep: noSleep })("x"),
    ).rejects.toThrow("not valid JSON");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

describe("withFallback and coachModel with both keys", () => {
  it("moves to Gemini when Groq stays rate-limited, and reports each step", async () => {
    const fetchMock = queueFetch(
      { status: 429, body: {}, headers: { "retry-after": "1" } },
      { status: 429, body: {}, headers: { "retry-after": "1" } },
      { status: 429, body: {}, headers: { "retry-after": "1" } },
      { status: 200, body: geminiReply([{ text: JSON.stringify(plan) }]) },
    );
    const events: unknown[] = [];
    const model = coachModel(
      { GROQ_API_KEY: KEY, GEMINI_API_KEY: KEY },
      { sleep: noSleep, onEvent: (e) => events.push(e) },
    );
    await expect(model("x")).resolves.toEqual(plan);
    const urls = fetchMock.mock.calls.map((c) => String(c[0]));
    expect(urls.slice(0, 3).every((u) => u.includes("api.groq.com"))).toBe(
      true,
    );
    expect(urls[3]).toContain("generativelanguage.googleapis.com");
    expect(events).toEqual([
      { provider: "Groq", action: "retry", status: 429, waitMs: 1000 },
      { provider: "Groq", action: "retry", status: 429, waitMs: 1000 },
      { provider: "Groq", action: "fallback", status: 429 },
      { provider: "Gemini", action: "served", model: GEMINI_MODEL },
    ]);
  });

  it("does not switch provider for a bad reply", async () => {
    const primary = vi.fn(async () => {
      throw new Error("Groq reply was not valid JSON");
    });
    const fallback = vi.fn(async () => ({}));
    await expect(withFallback(primary, fallback)("x")).rejects.toThrow(
      "not valid JSON",
    );
    expect(fallback).not.toHaveBeenCalled();
  });

  // A chat reply with no text is no answer, so the chat chain tries the other
  // provider; it is not retried on the same one (review of 11 Nov).
  it("moves a chat turn to Gemini when Groq answers with no text", async () => {
    const fetchMock = queueFetch(
      { status: 200, body: groqReply("") },
      { status: 200, body: geminiReply([{ text: "Rest 90 seconds." }]) },
    );
    const events: ProviderEvent[] = [];
    const model = coachChatModel(
      { GROQ_API_KEY: KEY, GEMINI_API_KEY: KEY },
      { sleep: noSleep, onEvent: (e) => events.push(e) },
    );
    await expect(
      model([{ role: "user", content: "how long between sets?" }]),
    ).resolves.toBe("Rest 90 seconds.");
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(String(fetchMock.mock.calls[1][0])).toContain(
      "generativelanguage.googleapis.com",
    );
    expect(events).toEqual([
      { provider: "Groq", action: "fallback", status: 200 },
      { provider: "Gemini", action: "served", model: GEMINI_MODEL },
    ]);
  });

  // The plan path is unchanged: an empty plan reply goes back to generatePlan, which
  // asks again with the problems listed, rather than to the other provider.
  it("does not switch provider for an empty plan reply", async () => {
    const fetchMock = queueFetch(
      { status: 200, body: groqReply("") },
      { status: 200, body: geminiReply([{ text: JSON.stringify(plan) }]) },
    );
    const model = coachModel(
      { GROQ_API_KEY: KEY, GEMINI_API_KEY: KEY },
      { sleep: noSleep },
    );
    await expect(model("x")).rejects.toThrow("Groq reply had no text");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("uses one provider when only its key is set", async () => {
    const fetchMock = queueFetch({ status: 503, body: {} });
    const model = coachModel(
      { GROQ_API_KEY: KEY },
      { retries: 0, sleep: noSleep },
    );
    await expect(model("x")).rejects.toThrow("HTTP 503");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
