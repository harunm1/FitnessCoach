// Demo mode in the provider chain (#59, D12): no retry waits and a short call limit, so a provider drop reaches the fallback at once.
import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import {
  coachChatModel,
  coachChatStream,
  coachModel,
  DEMO_TIMEOUT_MS,
  groqModel,
  isDemoMode,
  ProviderError,
  retryOptionsFor,
  type ProviderEvent,
} from "./providers";
import { sharedProviderHealth } from "./providerHealth";

// The shared health memory (D52) lives for the whole file; each test starts with none.
beforeEach(() => sharedProviderHealth.reset());

const KEY = "test-key-not-real";
const BOTH = { GROQ_API_KEY: KEY, GEMINI_API_KEY: KEY };
const DEMO = { ...BOTH, COACH_DEMO_MODE: "1" };
const plan = { name: "P", days: [] };
const HTTP_OK = 200;
const HTTP_TOO_MANY = 429;
const EIGHT_SECONDS = 8_000;
const SHORT_LIMIT_MS = 50;
const WELL_UNDER_DEFAULT_MS = 2_000; // far below the 30 s default limit
const ONE_CALL_EACH = 2; // Groq once, then Gemini once
const RETRIES_OUTSIDE_DEMO = 2;

const rateLimited = () =>
  new Response("{}", {
    status: HTTP_TOO_MANY,
    headers: { "retry-after": "1" },
  });
const geminiOk = (text: string) =>
  new Response(
    JSON.stringify({ candidates: [{ content: { parts: [{ text }] } }] }),
    { status: HTTP_OK },
  );

// Groq always answers 429; Gemini answers with the given text.
function groqDownGeminiUp(text: string) {
  const fn = vi.fn(async (url: string) =>
    url.includes("groq") ? rateLimited() : geminiOk(text),
  );
  vi.stubGlobal("fetch", fn);
  return fn;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("isDemoMode and retryOptionsFor", () => {
  it("reads COACH_DEMO_MODE as 1 or true, and nothing else", () => {
    expect(isDemoMode({ COACH_DEMO_MODE: "1" })).toBe(true);
    expect(isDemoMode({ COACH_DEMO_MODE: " TRUE " })).toBe(true);
    expect(isDemoMode({ COACH_DEMO_MODE: "0" })).toBe(false);
    expect(isDemoMode({ COACH_DEMO_MODE: "" })).toBe(false);
    expect(isDemoMode({})).toBe(false);
  });

  it("turns off retries and shortens the call limit in demo mode only", () => {
    expect(DEMO_TIMEOUT_MS).toBe(EIGHT_SECONDS);
    expect(retryOptionsFor({ COACH_DEMO_MODE: "1" })).toMatchObject({
      retries: 0,
      timeoutMs: DEMO_TIMEOUT_MS,
    });
    expect(retryOptionsFor({})).toEqual({});
  });

  it("keeps the demo default when an option is passed as undefined", () => {
    expect(
      retryOptionsFor({ COACH_DEMO_MODE: "1" }, { timeoutMs: undefined }),
    ).toMatchObject({ retries: 0, timeoutMs: DEMO_TIMEOUT_MS });
  });

  it("keeps an explicit option over the demo default", () => {
    expect(
      retryOptionsFor({ COACH_DEMO_MODE: "1" }, { timeoutMs: SHORT_LIMIT_MS }),
    ).toMatchObject({ retries: 0, timeoutMs: SHORT_LIMIT_MS });
  });
});

describe("coachModel in demo mode", () => {
  it("moves to the other provider on a rate limit without waiting or retrying", async () => {
    const fetchMock = groqDownGeminiUp(JSON.stringify(plan));
    const sleep = vi.fn(async () => {});
    const events: ProviderEvent[] = [];
    const model = coachModel(DEMO, { sleep, onEvent: (e) => events.push(e) });
    await expect(model("Build a plan as JSON")).resolves.toEqual(plan);
    expect(sleep).not.toHaveBeenCalled();
    expect(fetchMock).toHaveBeenCalledTimes(ONE_CALL_EACH);
    expect(events.map((e) => e.action)).toEqual(["fallback", "served"]);
  });

  it("still retries outside demo mode (the D6 chain is unchanged)", async () => {
    groqDownGeminiUp(JSON.stringify(plan));
    const sleep = vi.fn(async () => {});
    await coachModel(BOTH, { sleep })("Build a plan as JSON");
    expect(sleep).toHaveBeenCalledTimes(RETRIES_OUTSIDE_DEMO);
  });

  it("applies to the chat model too", async () => {
    const fetchMock = groqDownGeminiUp("Keep your back flat.");
    const sleep = vi.fn(async () => {});
    const chat = coachChatModel(DEMO, { sleep });
    await expect(chat([{ role: "user", content: "Row cue?" }])).resolves.toBe(
      "Keep your back flat.",
    );
    expect(sleep).not.toHaveBeenCalled();
    expect(fetchMock).toHaveBeenCalledTimes(ONE_CALL_EACH);
  });
});

describe("the call limit", () => {
  const DEFAULT_LIMIT_MS = 30_000;

  it("uses 8 s in demo mode and 30 s otherwise when no limit is given", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => geminiOk(JSON.stringify(plan))),
    );
    const timeout = vi.spyOn(AbortSignal, "timeout");
    await coachModel({ ...DEMO, COACH_PROVIDER: "gemini" })("Plan as JSON");
    expect(timeout).toHaveBeenLastCalledWith(DEMO_TIMEOUT_MS);
    await coachModel({ ...BOTH, COACH_PROVIDER: "gemini" })("Plan as JSON");
    expect(timeout).toHaveBeenLastCalledWith(DEFAULT_LIMIT_MS);
    timeout.mockRestore();
  });

  // Headers arrived, then the body stalled until the limit aborted the read.
  const bodyStalled = () =>
    ({
      ok: true,
      status: HTTP_OK,
      headers: new Headers(),
      json: () => Promise.reject(new DOMException("aborted", "TimeoutError")),
      text: async () => "",
    }) as unknown as Response;

  it("treats a body that breaks off mid-read as a network drop, worth a retry", async () => {
    const broken = {
      ok: true,
      status: HTTP_OK,
      headers: new Headers(),
      json: () => Promise.reject(new TypeError("terminated")),
      text: async () => "",
    } as unknown as Response;
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => broken),
    );
    const error = await groqModel(KEY)("Plan as JSON").catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ProviderError);
    expect((error as ProviderError).timedOut).toBe(false);
    expect((error as ProviderError).retryable).toBe(true);
  });

  it("reports a body that stalls after the headers as a provider timeout", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => bodyStalled()),
    );
    const error = await groqModel(KEY)("Plan as JSON").catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ProviderError);
    expect((error as ProviderError).timedOut).toBe(true);
  });

  it("moves to the other provider when the first one's body stalls", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) =>
        url.includes("groq") ? bodyStalled() : geminiOk(JSON.stringify(plan)),
      ),
    );
    await expect(coachModel(DEMO)("Plan as JSON")).resolves.toEqual(plan);
  });

  // A provider that never answers until the request is aborted.
  function stalled() {
    const fn = vi.fn(
      (_url: string, init: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          init.signal?.addEventListener("abort", () =>
            reject(init.signal?.reason),
          );
        }),
    );
    vi.stubGlobal("fetch", fn);
    return fn;
  }

  it("stops a stalled call at the given limit and reports a timeout", async () => {
    stalled();
    const started = Date.now();
    const error = await groqModel(KEY, undefined, undefined, {
      timeoutMs: SHORT_LIMIT_MS,
    })("Build a plan as JSON").catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ProviderError);
    expect((error as ProviderError).timedOut).toBe(true);
    expect(Date.now() - started).toBeLessThan(WELL_UNDER_DEFAULT_MS);
  });

  it("passes the limit from coachModel's options to both providers", async () => {
    const fetchMock = stalled();
    const started = Date.now();
    const model = coachModel(DEMO, { timeoutMs: SHORT_LIMIT_MS });
    await expect(model("Build a plan as JSON")).rejects.toBeInstanceOf(
      ProviderError,
    );
    expect(fetchMock).toHaveBeenCalledTimes(ONE_CALL_EACH);
    expect(Date.now() - started).toBeLessThan(WELL_UNDER_DEFAULT_MS);
  });
});

describe("the streamed chat in demo mode (the call the chat screen makes)", () => {
  const DEFAULT_LIMIT_MS = 30_000;
  const geminiStream = (text: string) =>
    new Response(
      `data: ${JSON.stringify({ candidates: [{ content: { parts: [{ text }] } }] })}

`,
      { status: HTTP_OK },
    );
  afterEach(() => {
    vi.restoreAllMocks();
  });
  const ask = async (stream: ReturnType<typeof coachChatStream>) => {
    let reply = "";
    for await (const piece of stream([{ role: "user", content: "Row cue?" }])) {
      reply += piece;
    }
    return reply;
  };

  it("limits each streamed call to 8 s in demo mode and 30 s otherwise", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => geminiStream("Keep your back flat.")),
    );
    const timeout = vi.spyOn(AbortSignal, "timeout");
    await ask(coachChatStream({ ...DEMO, COACH_PROVIDER: "gemini" }));
    expect(timeout).toHaveBeenLastCalledWith(DEMO_TIMEOUT_MS);
    await ask(coachChatStream({ ...BOTH, COACH_PROVIDER: "gemini" }));
    expect(timeout).toHaveBeenLastCalledWith(DEFAULT_LIMIT_MS);
    timeout.mockRestore();
  });

  it("gives both providers the 8 s limit when the first one is down", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) =>
        url.includes("groq") ? rateLimited() : geminiStream("Keep it flat."),
      ),
    );
    const timeout = vi.spyOn(AbortSignal, "timeout");
    await expect(ask(coachChatStream(DEMO))).resolves.toBe("Keep it flat.");
    expect(timeout.mock.calls.map(([ms]) => ms)).toEqual([
      DEMO_TIMEOUT_MS,
      DEMO_TIMEOUT_MS,
    ]);
    timeout.mockRestore();
  });

  it("moves to the other provider when the first stream hangs until its limit", async () => {
    // The first call's signal is already timed out; every later one is a real signal.
    const real = AbortSignal.timeout.bind(AbortSignal);
    let calls = 0;
    vi.spyOn(AbortSignal, "timeout").mockImplementation((ms) =>
      calls++ === 0
        ? AbortSignal.abort(new DOMException("limit", "TimeoutError"))
        : real(ms),
    );
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init: RequestInit) => {
        if (url.includes("groq")) throw init.signal?.reason;
        return geminiStream("Keep it flat.");
      }),
    );
    await expect(ask(coachChatStream(DEMO))).resolves.toBe("Keep it flat.");
  });
});
