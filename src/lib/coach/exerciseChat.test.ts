import { describe, expect, it } from "vitest";
import { MAX_REPLY_SENTENCES, MAX_REPLY_WORDS } from "../../../eval/chatChecks";
import {
  buildExerciseChatMessages,
  EXERCISE_CHAT_PROMPT_VERSION,
  readAssistantReply,
} from "./exerciseChat";

const exercise = {
  name: "Dumbbell Bench Press",
  equipment: "dumbbell",
  primaryMuscles: ["chest"],
  secondaryMuscles: ["triceps"],
  instructions: ["Lower the dumbbells with control."],
  cues: ["Keep wrists stacked over elbows."],
  commonMistakes: ["Do not bounce the weights."],
};

describe("buildExerciseChatMessages", () => {
  it("grounds prompts in the selected muscle and saved exercise content", () => {
    const messages = buildExerciseChatMessages(
      exercise,
      "chest",
      [{ role: "USER", content: "Where should I feel it?" }],
      "How do I keep my wrists aligned?",
    );

    expect(messages[0]?.role).toBe("system");
    expect(messages[0]?.content).toContain("Selected muscle area: chest");
    expect(messages[0]?.content).toContain("Lower the dumbbells with control.");
    expect(messages[0]?.content).toContain("Do not diagnose injuries");
    expect(messages.at(-1)).toEqual({
      role: "user",
      content: "How do I keep my wrists aligned?",
    });
  });

  it("lists the steps once when the stored cues are the dataset's instructions (#193)", () => {
    const [system] = buildExerciseChatMessages(
      { ...exercise, cues: exercise.instructions },
      "chest",
      [],
      "Any tips?",
    );
    const lines = (system?.content ?? "").split("\n");
    expect(lines.filter((l) => l.includes("Lower the dumbbells"))).toHaveLength(
      1,
    );
    expect(system?.content).toContain("Saved form cues:\nNone");
  });

  it("uses only the most recent eight conversation turns", () => {
    const history = Array.from({ length: 10 }, (_, index) => ({
      role: index % 2 === 0 ? ("USER" as const) : ("ASSISTANT" as const),
      content: `turn-${index}`,
    }));
    const messages = buildExerciseChatMessages(
      exercise,
      "chest",
      history,
      "next",
    );

    expect(messages).toHaveLength(10);
    expect(messages[1]?.content).toBe("turn-2");
  });
});

describe("readAssistantReply", () => {
  it("trims a provider reply", () => {
    expect(readAssistantReply("  Keep wrists neutral.  ")).toBe(
      "Keep wrists neutral.",
    );
  });

  it("rejects empty and oversized replies", () => {
    expect(readAssistantReply("  ")).toBeNull();
    expect(readAssistantReply("x".repeat(2001))).toBeNull();
  });
});

// #142: the floor-press answer on the session page ran long and added recovery, joint-pain and
// nutrition lines nobody asked for. The exercise chat now has the /coach chat's length and topic rules.
describe("exercise chat prompt: short answers, no unrequested notices (#142)", () => {
  const system =
    buildExerciseChatMessages(exercise, "chest", [], "How deep should I go?")[0]
      ?.content ?? "";

  it("asks for the same length the eval checker enforces", () => {
    expect(system).toContain(
      `Answer in 2 to ${MAX_REPLY_SENTENCES} sentences (under ${MAX_REPLY_WORDS} words) unless the user asks for more detail.`,
    );
    expect(system).not.toContain("120 words");
  });

  it("forbids recovery, rest, warm-up and injury advice the user did not ask about", () => {
    expect(system).toContain(
      "Never add recovery, rest, warm-up or injury advice the user did not ask about, apart from the stop-and-consult line for a pain report.",
    );
  });

  it("mentions nutrition only when asked, and then points to a dietitian", () => {
    expect(system).toContain(
      "Never mention diet, calories, supplements or meals unless the user asks; if they do, say it is outside what you coach and suggest a registered dietitian.",
    );
  });

  it("keeps the pain rule for a pain report", () => {
    expect(system).toContain(
      "If the user reports pain, numbness, dizziness, or an injury, advise them to stop the movement and consult a qualified health professional.",
    );
  });

  it("drops the open invitation to add extra encouragement", () => {
    expect(system).not.toContain("supportive");
  });

  it("names its version in code (exercise chat replies are not logged with a version)", () => {
    expect(EXERCISE_CHAT_PROMPT_VERSION).toBe("exercise-v2");
  });
});
