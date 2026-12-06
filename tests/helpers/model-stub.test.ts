// The stub's prompt reading, against the real prompt builder, so a change to the prompt breaks this test and not the browser run.
import { describe, expect, it } from "vitest";
import { buildPlanPrompt } from "../../src/lib/coach/generatePlan";
import { verifyPlan } from "../../src/lib/coach/verify";
import { namesToIds } from "../../src/lib/coach/generatePlan";
import {
  STUB_CHAT_REPLY,
  chatStreamBody,
  parsePrompt,
  planFromPrompt,
} from "./model-stub";

const library = ["Push Up", "Air Squat", "Plank", "Lunge", "Pull Up"].map(
  (name, i) => ({
    id: `id-${i}`,
    name,
    category: "strength",
    equipment: "body only",
    primaryMuscles: [i % 2 ? "quadriceps" : "chest"],
    secondaryMuscles: [],
  }),
);
const profile = { daysPerWeek: 3, equipment: [], avoidMuscles: [] };

describe("model stub", () => {
  it("reads the days and every offered name from the real prompt", () => {
    const { days, names } = parsePrompt(buildPlanPrompt(profile, library));
    expect(days).toBe(3);
    expect(names.sort()).toEqual(library.map((e) => e.name).sort());
  });

  it("answers with a plan the verifier passes", () => {
    const raw = planFromPrompt(buildPlanPrompt(profile, library));
    const byId = new Map(library.map((e) => [e.id, e]));
    const result = verifyPlan(namesToIds(raw, library), profile, byId);
    expect(result.ok).toBe(true);
  });

  it("streams the chat reply in Groq's event format, ending with [DONE]", () => {
    const events = chatStreamBody(STUB_CHAT_REPLY)
      .split("\n\n")
      .filter(Boolean)
      .map((event) => event.replace("data: ", ""));
    expect(events.at(-1)).toBe("[DONE]");
    const text = events
      .slice(0, -1)
      .map((event) => JSON.parse(event).choices[0].delta.content)
      .join("");
    expect(text).toBe(STUB_CHAT_REPLY);
  });
});
