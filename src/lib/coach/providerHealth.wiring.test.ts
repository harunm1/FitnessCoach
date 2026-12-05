// The health memory wired into the three real provider chains (#222, D52): after Groq
// rate-limits once, the next plan, chat and streamed chat calls go to Gemini first, so
// Groq is asked once in total. Each test injects its own memory; fetch is mocked.
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  coachChatModel,
  coachChatStream,
  coachModel,
  type ProviderEvent,
} from "./providers";
import { createProviderHealth } from "./providerHealth";

const KEY = "test-key-not-real";
const BOTH = { GROQ_API_KEY: KEY, GEMINI_API_KEY: KEY, COACH_DEMO_MODE: "1" };
const HTTP_OK = 200;
const HTTP_TOO_MANY = 429;
const plan = { name: "P", days: [] };
const TWO_FRESH_CALLS = 2; // one Groq call per fresh memory

const rateLimited = () => new Response("{}", { status: HTTP_TOO_MANY });
const geminiOk = (text: string) =>
  new Response(
    JSON.stringify({ candidates: [{ content: { parts: [{ text }] } }] }),
    { status: HTTP_OK },
  );
const geminiStream = (text: string) =>
  new Response(
    `data: ${JSON.stringify({ candidates: [{ content: { parts: [{ text }] } }] })}\n\n`,
    { status: HTTP_OK },
  );

function groqDown(gemini: () => Response) {
  const fn = vi.fn(async (url: string) =>
    url.includes("groq") ? rateLimited() : gemini(),
  );
  vi.stubGlobal("fetch", fn);
  return fn;
}
const groqCalls = (fn: ReturnType<typeof groqDown>) =>
  fn.mock.calls.filter(([url]) => String(url).includes("groq")).length;

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("the provider chains with health memory", () => {
  it("coachModel asks Gemini first on the next call and records the skip", async () => {
    const fetchMock = groqDown(() => geminiOk(JSON.stringify(plan)));
    const events: ProviderEvent[] = [];
    const model = coachModel(BOTH, {
      health: createProviderHealth(),
      onEvent: (e) => events.push(e),
    });
    await expect(model("x")).resolves.toEqual(plan);
    await expect(model("x")).resolves.toEqual(plan);
    expect(groqCalls(fetchMock)).toBe(1);
    expect(events).toContainEqual({ provider: "Groq", action: "skipped" });
  });

  it("coachChatModel asks Gemini first on the next turn", async () => {
    const fetchMock = groqDown(() => geminiOk("Rest 90 seconds."));
    const chat = coachChatModel(BOTH, { health: createProviderHealth() });
    const turn = [{ role: "user" as const, content: "Rest?" }];
    await expect(chat(turn)).resolves.toBe("Rest 90 seconds.");
    await expect(chat(turn)).resolves.toBe("Rest 90 seconds.");
    expect(groqCalls(fetchMock)).toBe(1);
  });

  it("coachChatStream asks Gemini first on the next turn", async () => {
    const fetchMock = groqDown(() => geminiStream("Keep it flat."));
    const stream = coachChatStream(BOTH, undefined, createProviderHealth());
    const ask = async () =>
      (await Array.fromAsync(stream([{ role: "user", content: "Cue?" }]))).join(
        "",
      );
    await expect(ask()).resolves.toBe("Keep it flat.");
    await expect(ask()).resolves.toBe("Keep it flat.");
    expect(groqCalls(fetchMock)).toBe(1);
  });

  it("each memory is separate: a fresh one asks Groq first again", async () => {
    const fetchMock = groqDown(() => geminiOk(JSON.stringify(plan)));
    await coachModel(BOTH, { health: createProviderHealth() })("x");
    await coachModel(BOTH, { health: createProviderHealth() })("x");
    expect(groqCalls(fetchMock)).toBe(TWO_FRESH_CALLS);
  });
});
