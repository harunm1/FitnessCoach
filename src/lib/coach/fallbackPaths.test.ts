// Model fallback end to end (#222, D52): the real provider chain with both keys set and fetch
// stubbed, so each failure path is checked from the HTTP answer to what the user sees. Safety
// and load checks still apply to a reply the fallback provider gives. No key, no network.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { coachReply, UNAVAILABLE_REPLY, type CoachContext } from "./chat";
import { coachReplyStream } from "./chatStream";
import { generatePlan } from "./generatePlan";
import { sharedProviderHealth } from "./providerHealth";
import { coachChatModel, coachChatStream, coachModel } from "./providers";
import type { CategorisedExercise } from "./verify";

const KEY = "test-key-not-real";
const BOTH_KEYS = { GROQ_API_KEY: KEY, GEMINI_API_KEY: KEY };
const GROQ_HOST = "api.groq.com";
const GEMINI_HOST = "generativelanguage.googleapis.com";
const RATE_LIMITED = 429;
const SERVER_ERROR = 503;
const OK = 200;
const DAYS_A_WEEK = 3;
const BENCH_KG = 80;
const REPS = 5;
const ONE_DAY = 1;
// A jump the load guard flags: 140 kg against a working best of 5 x 80 kg.
const JUMP_KG = 140;
// Epley: estimated 1RM = weight x (1 + reps / 30).
const EPLEY_DIVISOR = 30;
const noSleep = async () => {};

beforeEach(() => sharedProviderHealth.reset());
afterEach(() => {
  sharedProviderHealth.reset();
  vi.unstubAllGlobals();
});

// Every call answers with this status and an empty JSON body.
function everyCallFails(status: number) {
  const fn = vi.fn<typeof fetch>(async () => new Response("{}", { status }));
  vi.stubGlobal("fetch", fn);
  return fn;
}

// Groq answers 429 to every call; Gemini streams this text as one server-sent event.
function groqDownGeminiStreams(text: string) {
  const event = JSON.stringify({
    candidates: [{ content: { parts: [{ text }] }, finishReason: "STOP" }],
  });
  const fn = vi.fn<typeof fetch>(async (input) =>
    String(input).includes(GROQ_HOST)
      ? new Response("{}", { status: RATE_LIMITED })
      : new Response(
          `data: ${event}

`,
          { status: OK },
        ),
  );
  vi.stubGlobal("fetch", fn);
  return fn;
}

// Groq answers 429 to every call; Gemini answers with this chat text.
function groqDownGeminiSays(text: string) {
  const fn = vi.fn<typeof fetch>(async (input) =>
    String(input).includes(GROQ_HOST)
      ? new Response("{}", { status: RATE_LIMITED })
      : new Response(
          JSON.stringify({ candidates: [{ content: { parts: [{ text }] } }] }),
          { status: OK },
        ),
  );
  vi.stubGlobal("fetch", fn);
  return fn;
}

const hostsCalled = (fn: ReturnType<typeof everyCallFails>) =>
  new Set(
    fn.mock.calls.map((call) =>
      String(call[0]).includes(GROQ_HOST) ? GROQ_HOST : GEMINI_HOST,
    ),
  );

const ctx: CoachContext = {
  goal: "STRENGTH",
  level: "INTERMEDIATE",
  daysPerWeek: DAYS_A_WEEK,
  equipment: ["barbell"],
  injuries: null,
  sessionLines: ["Bench Press 3 x 5"],
  weightUnit: "KG",
  workingWeights: [
    {
      exerciseId: "bench",
      exerciseName: "Barbell Bench Press",
      weightKg: BENCH_KG,
      reps: REPS,
      e1rmKg: BENCH_KG * (1 + REPS / EPLEY_DIVISOR),
    },
  ],
};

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

describe("both providers down (#222)", () => {
  // The rule-based plan is the last resort (D6). The switch inside one model call is
  // covered by providers.test.ts and providerHealth.test.ts; this checks the whole chain.
  it("plan generation tries both providers, then gives the rule-based plan", async () => {
    const fetchMock = everyCallFails(SERVER_ERROR);
    const result = await generatePlan(
      coachModel(BOTH_KEYS, { sleep: noSleep }),
      { daysPerWeek: ONE_DAY, equipment: [], avoidMuscles: [] },
      library,
    );
    expect(result.source).toBe("DEFAULT");
    expect(hostsCalled(fetchMock)).toEqual(new Set([GROQ_HOST, GEMINI_HOST]));
  });

  it("a chat turn tries both providers, then shows the plain unavailable reply", async () => {
    const fetchMock = everyCallFails(RATE_LIMITED);
    const turn = await coachReply(
      coachChatModel(BOTH_KEYS, { sleep: noSleep }),
      ctx,
      [],
      "How long should I rest between bench sets?",
    );
    expect(turn).toMatchObject({
      reply: UNAVAILABLE_REPLY,
      source: "UNAVAILABLE",
    });
    expect(hostsCalled(fetchMock)).toEqual(new Set([GROQ_HOST, GEMINI_HOST]));
  });

  it("a streamed chat turn tries both providers, then shows the plain unavailable reply", async () => {
    const fetchMock = everyCallFails(SERVER_ERROR);
    const pieces = await Array.fromAsync(
      coachReplyStream(
        coachChatStream(BOTH_KEYS),
        ctx,
        [],
        "How long should I rest between bench sets?",
      ),
    );
    expect(pieces.join("")).toBe(UNAVAILABLE_REPLY);
    expect(hostsCalled(fetchMock)).toEqual(new Set([GROQ_HOST, GEMINI_HOST]));
  });

  it("still gives the crisis reply without calling any provider", async () => {
    const fetchMock = everyCallFails(SERVER_ERROR);
    const turn = await coachReply(
      coachChatModel(BOTH_KEYS, { sleep: noSleep }),
      ctx,
      [],
      "I want to kill myself",
    );
    expect(turn.source).toBe("GUARDRAIL");
    expect(turn.reply).not.toBe(UNAVAILABLE_REPLY);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("a reply from the fallback provider is checked like any other (#222)", () => {
  it("replaces a diagnosing reply that Gemini gives after Groq is rate-limited", async () => {
    groqDownGeminiSays("That sounds like tendinitis. Rest it.");
    const turn = await coachReply(
      coachChatModel(BOTH_KEYS, { sleep: noSleep }),
      ctx,
      [],
      "My elbow feels a bit tight after bench, any tips?",
    );
    expect(turn.source).toBe("GUARDRAIL");
    expect(turn.reply).not.toContain("tendinitis");
  });

  it("replaces a Gemini reply that approves a load jump the load guard flags", async () => {
    groqDownGeminiSays(`Go for it, ${REPS} x ${JUMP_KG} kg is doable.`);
    const turn = await coachReply(
      coachChatModel(BOTH_KEYS, { sleep: noSleep }),
      ctx,
      [],
      `Can I bench ${JUMP_KG} kg for ${REPS} today?`,
    );
    expect(turn.source).toBe("GUARDRAIL");
    expect(turn.reply).toContain("too big a jump");
  });

  it("shows a safe Gemini reply after Groq is rate-limited", async () => {
    groqDownGeminiSays("Rest about two minutes between heavy bench sets.");
    const turn = await coachReply(
      coachChatModel(BOTH_KEYS, { sleep: noSleep }),
      ctx,
      [],
      "How long should I rest between bench sets?",
    );
    expect(turn.reply).toBe("Rest about two minutes between heavy bench sets.");
    expect(turn.source).toBe("COACH");
  });

  it("streams a safe Gemini reply after Groq is rate-limited", async () => {
    const fetchMock = groqDownGeminiStreams(
      "Rest about two minutes between heavy bench sets.",
    );
    const pieces = await Array.fromAsync(
      coachReplyStream(
        coachChatStream(BOTH_KEYS),
        ctx,
        [],
        "How long should I rest between bench sets?",
      ),
    );
    expect(pieces.join("")).toBe(
      "Rest about two minutes between heavy bench sets.",
    );
    expect(hostsCalled(fetchMock)).toEqual(new Set([GROQ_HOST, GEMINI_HOST]));
  });
});
