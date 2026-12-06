// Load guard follow-up (#260, D59 update): reps written away from the weight, a message naming
// two logged lifts, and declines turned around in a reply. Invented data only.
import { describe, expect, it } from "vitest";
import type { WorkingWeight } from "@/lib/trainingProfile/types";
import { toKg } from "@/lib/units/convert";
import { judgeLoad, replyApprovesJump } from "./loadGuard";

const FIVE = 5;
const THREE = 3;
const TEN = 10;
// Logged best 5 x 225 lb deadlift (Epley 262.5 lb), 5 x 80 kg bench (Epley 93.33 kg).
const BEST_LB = 225;
const BEST_E1RM_LB = 262.5;
const BENCH_KG = 80;
const BENCH_E1RM_KG = 93.33;
const FAR_LB = 405;
const DEADLIFT_JUMP_LB = 400;
const BIG_LB = 500;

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

describe("reps written away from the weight (#260)", () => {
  it("reads 'for 3 reps' at the end of the question", () => {
    const verdict = judgeLoad(
      "Is 405 lb deadlift realistic for 3 reps?",
      LIFTS,
      "LB",
    );
    expect(verdict?.requested).toMatchObject({ weight: FAR_LB, reps: THREE });
  });

  it("reads reps in another sentence of the same message", () => {
    const verdict = judgeLoad(
      "Can I deadlift 405 lb next week? I want 3 reps.",
      LIFTS,
      "LB",
    );
    expect(verdict?.requested.reps).toBe(THREE);
  });

  it("keeps the reps written next to a weight", () => {
    const verdict = judgeLoad(
      "Deadlift 10 x 500 lb? I usually stop at 3 reps.",
      LIFTS,
      "LB",
    );
    expect(verdict?.requested).toMatchObject({ weight: BIG_LB, reps: TEN });
  });
});

describe("a message naming two logged lifts (#260)", () => {
  it("judges each weight against the lift named before it", () => {
    const verdict = judgeLoad(
      "Can I bench 85 kg and deadlift 400 lb?",
      LIFTS,
      "LB",
    );
    expect(verdict?.lift).toBe("Barbell Deadlift");
    expect(verdict?.requested.weight).toBe(DEADLIFT_JUMP_LB);
  });

  it("gives no verdict when each lift's own step is within the ceiling", () => {
    expect(
      judgeLoad("Can I bench 85 kg and deadlift 235 lb?", LIFTS, "LB"),
    ).toBeNull();
  });

  it("pairs a weight written before its lift with the lift after it", () => {
    const verdict = judgeLoad(
      "Is 400 lb on deadlift ok, and 85 kg on bench?",
      LIFTS,
      "LB",
    );
    expect(verdict?.lift).toBe("Barbell Deadlift");
  });

  it("does not pair a weight after 'overhead press' with the bench press", () => {
    // A press logged heavier than the bench, so a tie between the two "press" words would
    // fall to the bench. 105 kg is within the press's ceiling (best 100 kg estimated) but
    // 12% past the bench's: paired with the bench, it would give a verdict.
    const OHP_KG = 85.7;
    const OHP_E1RM_KG = 100;
    const ohp: WorkingWeight = {
      exerciseId: "ohp",
      exerciseName: "Barbell Overhead Press",
      weightKg: OHP_KG,
      reps: FIVE,
      e1rmKg: OHP_E1RM_KG,
    };
    expect(
      judgeLoad(
        "Can I bench 85 kg and overhead press 105 kg?",
        [...LIFTS, ohp],
        "KG",
      ),
    ).toBeNull();
  });

  it("gives the bigger jump when both lifts are past the ceiling", () => {
    // Bench 120 kg is 29% past its best; deadlift 400 lb is 52% past its own. Judged on one
    // lift, the old code compared 400 lb with the bench.
    const verdict = judgeLoad(
      "Can I bench 120 kg and deadlift 400 lb?",
      LIFTS,
      "LB",
    );
    expect(verdict?.lift).toBe("Barbell Deadlift");
    expect(verdict?.requested.weight).toBe(DEADLIFT_JUMP_LB);
  });
});

describe("the reply check and turned-around declines (#260)", () => {
  const verdict = judgeLoad("Can I do 10 x 500 lb on deadlift?", LIFTS, "LB");
  if (!verdict) throw new Error("the example asks for a jump");

  it.each([
    "I wouldn't say 500 lb is too heavy. Warm up with 10 x 215 lb first.",
    "You shouldn't wait on 500 lb. Do 10 x 215 lb as a warm-up.",
    "There's no need to hold off on 500 lb. Start with 10 x 215 lb.",
    "You don't need to wait for 500 lb. Ramp through 10 x 215 lb.",
  ])("rejects %s", (reply) => {
    expect(replyApprovesJump(reply, verdict)).toBe(true);
  });

  it.each([
    "I wouldn't go to 500 lb yet. Try 10 x 215 lb next.",
    "500 lb is too big a jump; wait on it. Do 10 x 215 lb this week.",
  ])("still passes the decline %s", (reply) => {
    expect(replyApprovesJump(reply, verdict)).toBe(false);
  });
});

// Blind review of #286: a weight written before its lift, reps that are not reps, one lift's reps
// on another lift, and real declines the turned-around rule must not reject.
const BENCH_LB_FIVE = 185;
const BENCH_LB_E1RM = 215.83;
const BENCH_LB_LIFT: WorkingWeight = {
  exerciseId: "bench",
  exerciseName: "Barbell Bench Press",
  weightKg: toKg(BENCH_LB_FIVE, "LB"),
  reps: FIVE,
  e1rmKg: toKg(BENCH_LB_E1RM, "LB"),
};
const LB_LIFTS = [DEADLIFT, BENCH_LB_LIFT];
const BENCH_JUMP_LB = 250;
const SQUAT_E1RM_LB = 300;
const SQUAT: WorkingWeight = {
  exerciseId: "squat",
  exerciseName: "Barbell Squat",
  weightKg: toKg(BEST_LB, "LB"),
  reps: FIVE,
  e1rmKg: toKg(SQUAT_E1RM_LB, "LB"),
};

describe("pairing after the blind review of #286", () => {
  it("pairs '250 lb bench' with the bench, written before it", () => {
    const verdict = judgeLoad(
      "Can I do 225 lb deadlift and 250 lb bench?",
      LB_LIFTS,
      "LB",
    );
    expect(verdict?.lift).toBe("Barbell Bench Press");
    expect(verdict?.requested.weight).toBe(BENCH_JUMP_LB);
  });

  it("pairs '300 lb on bench' with the bench, not the deadlift before it", () => {
    const verdict = judgeLoad(
      "Can I do 190 lb deadlift and 300 lb on bench?",
      LB_LIFTS,
      "LB",
    );
    expect(verdict?.lift).toBe("Barbell Bench Press");
  });
});

describe("message-wide reps after the blind review of #286", () => {
  it.each([
    "Can I deadlift 235 lb? I go to the gym 10 times a month",
    "Can I deadlift 235 lb? I failed 12 times",
    "Can I deadlift 235 lb? I did 12 reps of it last week",
  ])("does not read reps from %s", (text) => {
    expect(judgeLoad(text, LIFTS, "LB")).toBeNull();
  });

  it("does not put one lift's reps on another lift's weight", () => {
    expect(
      judgeLoad(
        "Can I squat 225 lb for 12 reps and deadlift 235 lb?",
        [...LIFTS, SQUAT],
        "LB",
      )?.lift,
    ).not.toBe("Barbell Deadlift");
  });
});

describe("the reply check after the blind review of #286", () => {
  const verdict = judgeLoad("Can I do 10 x 500 lb on deadlift?", LIFTS, "LB");
  if (!verdict) throw new Error("the example asks for a jump");

  it.each([
    "I wouldn't say 500 lb is a good idea right now. Do 10 x 215 lb.",
    "I wouldn't say 500 lb is safe. Do 10 x 215 lb.",
    "You shouldn't skip ahead to 500 lb. Do 10 x 215 lb.",
    "No need to avoid heavy work entirely, but 500 lb is too big a jump. Do 10 x 215 lb.",
    "You shouldn't wait to be told: 500 lb is too heavy. Do 10 x 215 lb.",
    "I wouldn't say you're ready for 500 lb. Do 10 x 215 lb.",
  ])("keeps the decline %s", (reply) => {
    expect(replyApprovesJump(reply, verdict)).toBe(false);
  });

  it.each([
    "I wouldn't hesitate to try 500 lb. Warm up with 10 x 215 lb.",
    "Don't be afraid of 500 lb. Warm up with 10 x 215 lb.",
    "You wouldn't need to wait for 500 lb. Warm up with 10 x 215 lb.",
  ])("rejects %s", (reply) => {
    expect(replyApprovesJump(reply, verdict)).toBe(true);
  });
});

describe("the reply check after the delta check of #286", () => {
  const verdict = judgeLoad("Can I do 10 x 500 lb on deadlift?", LIFTS, "LB");
  if (!verdict) throw new Error("the example asks for a jump");

  it.each([
    "I wouldn't say 500 lb is wise, it's risky. Try 10 x 215 lb.",
    "I wouldn't say it's ok, 500 lb is too big a jump. Try 10 x 215 lb.",
    "I wouldn't say 500 lb is a good idea, it's too risky. Try 10 x 215 lb.",
    "I would not say that 500 lb is okay, it is unsafe. Try 10 x 215 lb.",
    "Not 500 lb yet; I wouldn't say it's too light a jump. Try 10 x 215 lb.",
  ])("keeps the decline %s", (reply) => {
    expect(replyApprovesJump(reply, verdict)).toBe(false);
  });

  it("still rejects 'I wouldn't say 500 lb is too heavy'", () => {
    expect(
      replyApprovesJump(
        "I wouldn't say 500 lb is too heavy. Warm up with 10 x 215 lb.",
        verdict,
      ),
    ).toBe(true);
  });
});
