// Load-progression guard (D59): a requested load for a logged lift is judged against the
// user's own recent best by estimated 1RM, with a 10% ceiling (ACSM 2009 progression models).
// Invented data only.
import { describe, expect, it } from "vitest";
import type { WorkingWeight } from "@/lib/trainingProfile/types";
import { toKg } from "@/lib/units/convert";
import {
  guardReply,
  judgeLoad,
  LOAD_CEILING,
  loadFactLines,
  replyApprovesJump,
} from "./loadGuard";

const TEN_PERCENT = 0.1;
const FIVE = 5;
const TEN = 10;
const SINGLE = 1;
// His example: logged best 5 x 225 lb deadlift (Epley estimate 262.5 lb); asks for 10 x 500 lb.
const BEST_LB = 225;
const BEST_E1RM_LB = 262.5;
const ASKED_LB = 500;
// 262.5 x 1.10 = 288.75 estimated max; for 10 reps 288.75 / (1 + 10/30) = 216.6, down to 215.
const NEXT_LB = 215;
const WITHIN_LB = 235;
const SINGLE_ASK_LB = 400;
// Bench: logged 5 x 80 kg (Epley 93.33 kg). 93.33 x 1.10 = 102.67; / (1 + 5/30) = 88.0 -> 87.5.
const BENCH_KG = 80;
const BENCH_E1RM_KG = 93.33;
const NEXT_BENCH_KG = 87.5;

const DEADLIFT: WorkingWeight = {
  exerciseId: "deadlift",
  exerciseName: "Barbell Deadlift",
  weightKg: toKg(BEST_LB, "LB"),
  reps: FIVE,
  e1rmKg: toKg(BEST_E1RM_LB, "LB"),
};
const BENCH: WorkingWeight = {
  exerciseId: "bench",
  exerciseName: "Barbell Bench Press",
  weightKg: BENCH_KG,
  reps: FIVE,
  e1rmKg: BENCH_E1RM_KG,
};
const LIFTS = [DEADLIFT, BENCH];

describe("judgeLoad", () => {
  it("flags his example: 10 x 500 lb against a logged 5 x 225 lb, with the next step from his numbers", () => {
    const verdict = judgeLoad("can I do 10 x 500 lb on deadlift?", LIFTS, "LB");
    expect(verdict?.lift).toBe("Barbell Deadlift");
    expect(verdict?.requested).toMatchObject({ weight: ASKED_LB, reps: TEN });
    expect(verdict?.best).toMatchObject({ weight: BEST_LB, reps: FIVE });
    expect(verdict?.next).toEqual({ weight: NEXT_LB, reps: TEN });
  });

  it("uses a 10% ceiling", () => {
    expect(LOAD_CEILING).toBe(TEN_PERCENT);
  });

  it("lets a step within the ceiling through", () => {
    expect(
      judgeLoad(`deadlift ${WITHIN_LB} lb for 5 today?`, LIFTS, "LB"),
    ).toBeNull();
  });

  it("reads the weight unit written in the message over the user's unit", () => {
    const verdict = judgeLoad("bench press 120 kg x 5?", LIFTS, "LB");
    expect(verdict?.lift).toBe("Barbell Bench Press");
    expect(verdict?.unit).toBe("KG");
    expect(verdict?.next).toEqual({ weight: NEXT_BENCH_KG, reps: FIVE });
  });

  it("reads 'for 10' and 'lbs', and a bare 'reps x weight' in the user's unit", () => {
    expect(
      judgeLoad("I want to deadlift 500lbs for 10", LIFTS, "LB")?.requested,
    ).toMatchObject({ weight: ASKED_LB, reps: TEN });
    expect(
      judgeLoad("deadlift 10 x 500 next week", LIFTS, "LB")?.requested,
    ).toMatchObject({ weight: ASKED_LB, reps: TEN });
  });

  it("treats a load with no reps as a single", () => {
    expect(
      judgeLoad("could I pull 400 lb on deadlift", LIFTS, "LB")?.requested,
    ).toMatchObject({ weight: SINGLE_ASK_LB, reps: SINGLE });
  });

  it("judges the heaviest load in the message, not the history the user quotes", () => {
    const verdict = judgeLoad(
      "my deadlift is 5 x 225 lb, can I go to 10 x 500 lb?",
      LIFTS,
      "LB",
    );
    expect(verdict?.requested).toMatchObject({ weight: ASKED_LB, reps: TEN });
  });

  it("gives no verdict for a lift with no logged history, or a message with no load", () => {
    expect(judgeLoad("squat 10 x 500 lb?", LIFTS, "LB")).toBeNull();
    expect(judgeLoad("how is my deadlift going?", LIFTS, "LB")).toBeNull();
    expect(judgeLoad("10 x 500 lb deadlift", [], "LB")).toBeNull();
  });
});

describe("the reply check and the code-written reply", () => {
  const verdict = judgeLoad("can I do 10 x 500 lb on deadlift?", LIFTS, "LB");
  if (!verdict) throw new Error("expected a verdict");

  it("rejects a reply that approves the jump", () => {
    expect(
      replyApprovesJump(
        "Sure, go for it: 10 x 500 lb is a great goal. Try 215 lb first if you like.",
        verdict,
      ),
    ).toBe(true);
  });

  it("rejects a reply that never gives the next step", () => {
    expect(
      replyApprovesJump(
        "That is a big jump. Work up slowly over the next weeks.",
        verdict,
      ),
    ).toBe(true);
  });

  it("passes a reply that declines and gives the next step from his numbers", () => {
    expect(
      replyApprovesJump(
        "That is far above your logged 5 x 225 lb. Try 10 x 215 lb next and build from there.",
        verdict,
      ),
    ).toBe(false);
  });

  it("writes a reply in code from the same numbers", () => {
    const reply = guardReply(verdict);
    expect(reply).toContain("5 x 225 lb");
    expect(reply).toContain("10 x 215 lb");
    expect(reply).toContain("10 x 500 lb");
    expect(replyApprovesJump(reply, verdict)).toBe(false);
  });

  it("states the verdict as prompt facts", () => {
    const lines = loadFactLines(verdict).join("\n");
    expect(lines).toContain("Barbell Deadlift");
    expect(lines).toContain("10 x 500 lb");
    expect(lines).toContain("5 x 225 lb");
    expect(lines).toContain("10 x 215 lb");
    expect(lines).toContain("Do not approve");
  });
});
