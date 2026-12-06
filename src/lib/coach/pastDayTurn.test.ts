// Coach memory in a chat turn (D60, #84), with a stub model: a message that names a day gets that
// day's sets in the prompt; a message without one gets none. Invented data only.
import { describe, expect, it } from "vitest";
import { coachReply, type CoachContext } from "./chat";
import type { ChatMessage } from "./guardrails";
import type { WorkoutDay } from "./pastDay";
import type { CoachChatModel } from "./providers";

const FIVE = 5;
const DAYS_A_WEEK = 3;
const BENCH_KG = 80;

const DAYS: WorkoutDay[] = [
  {
    day: "2026-10-24",
    exercises: [
      { name: "Bench Press", sets: [{ reps: FIVE, weightKg: BENCH_KG }] },
    ],
  },
];

const ctx: CoachContext = {
  goal: "STRENGTH",
  level: "INTERMEDIATE",
  daysPerWeek: DAYS_A_WEEK,
  equipment: ["barbell"],
  injuries: null,
  sessionLines: ["Bench Press 3 x 5"],
  weightUnit: "KG",
  workoutDays: DAYS,
  today: "2026-12-06",
  memoryFrom: "2026-08-08",
};

function stubModel() {
  const seen: ChatMessage[][] = [];
  const model: CoachChatModel = async (messages) => {
    seen.push(messages);
    return "Your bench that day was 5 x 80 kg.";
  };
  return { model, seen };
}

describe("a chat turn that names a past day (D60)", () => {
  it("puts that day's sets in the prompt", async () => {
    const { model, seen } = stubModel();
    await coachReply(
      model,
      ctx,
      [],
      "What did I do on 24 Oct, was it too heavy?",
    );
    const system = seen[0]?.[0]?.content ?? "";
    expect(system).toContain("Workout on 24 Oct 2026");
    expect(system).toContain("- Bench Press: 5 x 80 kg.");
  });

  it("says nothing was logged on a named day without a workout", async () => {
    const { model, seen } = stubModel();
    await coachReply(model, ctx, [], "What did I train on 25 Oct?");
    expect(seen[0]?.[0]?.content ?? "").toContain(
      "Workout on 25 Oct 2026: nothing logged that day.",
    );
  });

  it("adds no day when the message names none", async () => {
    const { model, seen } = stubModel();
    await coachReply(model, ctx, [], "How should I warm up for bench?");
    expect(seen[0]?.[0]?.content ?? "").not.toContain("Workout on");
  });
});
