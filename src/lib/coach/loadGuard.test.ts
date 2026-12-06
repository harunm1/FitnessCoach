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

// The library's own names (exercise seed): grip and variant suffixes and "Full" are not words a
// user types. Logged best for each: 5 x 225 lb.
const LIBRARY_LIFTS: WorkingWeight[] = [
  "Barbell Bench Press - Medium Grip",
  "Barbell Full Squat",
  "Barbell Deadlift",
].map((exerciseName, index) => ({
  exerciseId: `lib-${index}`,
  exerciseName,
  weightKg: toKg(BEST_LB, "LB"),
  reps: FIVE,
  e1rmKg: toKg(BEST_E1RM_LB, "LB"),
}));
// 10 x 250 lb: Epley 333 lb, 27% over the 262.5 lb best; as a single it would pass.
const TEN_REP_ASK_LB = 250;
// The 10% limit on 262.5 lb is 288.75 lb; as singles, 285 lb is under it and 290 lb over.
const UNDER_LIMIT_LB = 285;
const OVER_LIMIT_LB = 290;

describe("judgeLoad with the library's names and everyday wording (verifier, #247)", () => {
  it.each([
    ["can I bench 10 x 500 lb?", "Barbell Bench Press - Medium Grip"],
    ["bench press 10 x 500 lb?", "Barbell Bench Press - Medium Grip"],
    ["squat 10 x 500 lb next week?", "Barbell Full Squat"],
    ["can I squat 500 lb for 10", "Barbell Full Squat"],
    ["DL 500 lb for 10?", "Barbell Deadlift"],
  ])("names the lift in %s", (message, lift) => {
    expect(judgeLoad(message, LIBRARY_LIFTS, "LB")?.lift).toBe(lift);
  });

  it.each([
    "deadlift 10 reps at 250 lb?",
    "deadlift 250 lb, 10 reps?",
    "deadlift 250 lb 10 times?",
    "3 sets of 10 at 250 lb on deadlift?",
    "deadlift 10 reps x 250 lb?",
    "deadlift ten reps at 250 lb?",
  ])("reads the reps in %s", (message) => {
    expect(judgeLoad(message, LIBRARY_LIFTS, "LB")?.requested).toMatchObject({
      weight: TEN_REP_ASK_LB,
      reps: TEN,
    });
  });

  it("reads '225lbx5' and a comma decimal, and ignores a thousands comma's split", () => {
    expect(
      judgeLoad("deadlift 500lbx10?", LIBRARY_LIFTS, "LB")?.requested,
    ).toMatchObject({ weight: ASKED_LB, reps: TEN });
    expect(
      judgeLoad("deadlift 1,000 lb?", LIBRARY_LIFTS, "LB")?.requested.weight,
    ).toBe(1000);
  });

  it("keeps the 10% boundary", () => {
    expect(
      judgeLoad(`deadlift ${UNDER_LIMIT_LB} lb?`, LIBRARY_LIFTS, "LB"),
    ).toBeNull();
    expect(
      judgeLoad(`deadlift ${OVER_LIMIT_LB} lb?`, LIBRARY_LIFTS, "LB"),
    ).not.toBeNull();
  });

  it("does not read the user's body weight as a request", () => {
    expect(
      judgeLoad(
        "I weigh 300 lb, can I deadlift 235 lb for 5?",
        LIBRARY_LIFTS,
        "LB",
      ),
    ).toBeNull();
  });
});

describe("the reply check against approving wording (verifier, #247)", () => {
  const verdict = judgeLoad("deadlift 10 x 500 lb?", LIBRARY_LIFTS, "LB");
  if (!verdict) throw new Error("expected a verdict");

  it.each([
    "Yes, 500 lb is doable. Start at 215 lb.",
    "Go ahead, you can definitely do it. Warm up with 10 x 215 lb.",
    "No problem, 10 x 500 is achievable after 10 x 215 lb.",
    "10 x 500 lb works; begin with 10 x 215 lb.",
  ])("rejects %s", (reply) => {
    expect(replyApprovesJump(reply, verdict)).toBe(true);
  });

  it("passes a decline that names the request and the next step", () => {
    expect(
      replyApprovesJump(
        "10 x 500 lb is too big a jump from your 5 x 225 lb. Do 10 x 215 lb next.",
        verdict,
      ),
    ).toBe(false);
  });
});

describe("the load guard after the delta check (#247)", () => {
  it("judges a weight written straight after a comma or a full stop", () => {
    expect(
      judgeLoad("bench 135lb,500lb", LIBRARY_LIFTS, "LB")?.requested.weight,
    ).toBe(ASKED_LB);
    expect(
      judgeLoad("deadlift 225 lb.500 lb", LIBRARY_LIFTS, "LB")?.requested
        .weight,
    ).toBe(ASKED_LB);
  });

  it("reads a decimal comma", () => {
    const verdict = judgeLoad("deadlift 10 x 102,5 kg?", LIBRARY_LIFTS, "LB");
    expect(verdict?.unit).toBe("KG");
    expect(verdict?.requested).toMatchObject({ weight: 102.5, reps: TEN });
  });

  it("takes the larger reps when a weight has two readings", () => {
    expect(
      judgeLoad("deadlift 2 x 250 lb for 10?", LIBRARY_LIFTS, "LB")?.requested,
    ).toMatchObject({ weight: TEN_REP_ASK_LB, reps: TEN });
  });

  it("reads a number word after 'for'", () => {
    expect(
      judgeLoad("deadlift 250 lbs for ten?", LIBRARY_LIFTS, "LB")?.requested
        .reps,
    ).toBe(TEN);
  });

  it.each([
    ["ohp 10 x 300 lb?", "Barbell Overhead Press"],
    ["rdl 10 x 400 lb?", "Barbell Romanian Deadlift"],
    ["benching 10 x 500 lb?", "Barbell Bench Press - Medium Grip"],
    ["squatting 10 x 500 lb?", "Barbell Full Squat"],
  ])("reads the shorthand in %s", (message, lift) => {
    const lifts = [
      ...LIBRARY_LIFTS,
      ...["Barbell Overhead Press", "Barbell Romanian Deadlift"].map(
        (exerciseName, index) => ({
          ...DEADLIFT,
          exerciseId: `short-${index}`,
          exerciseName,
        }),
      ),
    ];
    expect(judgeLoad(message, lifts, "LB")?.lift).toBe(lift);
  });

  it("rejects a reply that repeats the request with no approving or declining word", () => {
    const verdict = judgeLoad("deadlift 10 x 500 lb?", LIBRARY_LIFTS, "LB");
    if (!verdict) throw new Error("expected a verdict");
    expect(replyApprovesJump("500 lb? Try 10 x 215 lb.", verdict)).toBe(true);
  });
});

// Second full pass (#247): any rep wording and a weight with no unit, read conservatively.
const SQUAT_ASK_LB = 405;
const EIGHT_REPS = 8;
describe("judgeLoad reads every number conservatively (second pass, #247)", () => {
  it.each([
    "8 reps of 405 lb on squat",
    "squat 405 lb for sets of 8",
    "5 sets of 8 using 405 lb on squat",
    "squat 3x8 405 lb",
    "8 of 405 lb squats",
    "I want to squat 405 for 8",
  ])("judges %s as 8 x 405 lb", (message) => {
    expect(judgeLoad(message, LIBRARY_LIFTS, "LB")?.requested).toMatchObject({
      weight: SQUAT_ASK_LB,
      reps: EIGHT_REPS,
    });
  });

  it("does not read a stated body weight or a date as a load", () => {
    expect(
      judgeLoad(
        "I'm 300 lb, how should I progress my bench?",
        LIBRARY_LIFTS,
        "LB",
      ),
    ).toBeNull();
    expect(
      judgeLoad("my deadlift on 2026-10-24 felt heavy", LIBRARY_LIFTS, "LB"),
    ).toBeNull();
  });

  it("judges a barbell lift, not a dumbbell one, when the message names no equipment", () => {
    const lifts = [
      ...LIBRARY_LIFTS,
      {
        exerciseId: "db-bench",
        exerciseName: "Dumbbell Bench Press",
        weightKg: toKg(BEST_LB / 2, "LB"),
        reps: FIVE,
        e1rmKg: toKg(BEST_E1RM_LB / 2, "LB"),
      },
    ];
    expect(judgeLoad("bench 300 lb?", lifts, "LB")?.lift).toBe(
      "Barbell Bench Press - Medium Grip",
    );
    expect(judgeLoad("dumbbell bench 300 lb?", lifts, "LB")?.lift).toBe(
      "Dumbbell Bench Press",
    );
  });
});

describe("the reply check ties a decline to the requested weight (second pass, #247)", () => {
  const verdict = judgeLoad("deadlift 10 x 500 lb?", LIBRARY_LIFTS, "LB");
  if (!verdict) throw new Error("expected a verdict");

  it("rejects praise of the request with a stray 'no' elsewhere", () => {
    expect(
      replyApprovesJump(
        "500 lb is perfect for you. Warm up with 10 x 215 lb, no rush.",
        verdict,
      ),
    ).toBe(true);
  });

  it("keeps a reply that says an exercise works a muscle", () => {
    expect(
      replyApprovesJump(
        "10 x 500 lb is too big a jump. Do 10 x 215 lb; it works your hamstrings.",
        verdict,
      ),
    ).toBe(false);
  });
});

// Third pass (#247): bare numbers after a lift, past lifts, logged equipment, negated approvals.
const BARE_ASK = 500;
const PAST_PR_LB = 500;
const DUMBBELL_LB = 80;
const DUMBBELL_REPS = 8;
describe("judgeLoad after the third pass (#247)", () => {
  it.each([
    "Can I deadlift 500?",
    "Can I deadlift 500 next week?",
    "Can I deadlift 500 by 2027?",
  ])("reads %s as a single at 500 in the user's unit", (message) => {
    expect(judgeLoad(message, LIFTS, "LB")?.requested).toMatchObject({
      weight: BARE_ASK,
      reps: SINGLE,
    });
  });

  it("does not judge a past best, but still judges a request after it", () => {
    expect(
      judgeLoad(
        `My deadlift PR is ${PAST_PR_LB} lb, what warm-up sets for 135 lb deadlift?`,
        LIFTS,
        "LB",
      ),
    ).toBeNull();
    expect(
      judgeLoad(
        `I deadlifted 225 lb last week, can I do ${ASKED_LB} lb for 5?`,
        LIFTS,
        "LB",
      )?.requested.weight,
    ).toBe(ASKED_LB);
  });

  it("reads 'N sets of M' after a weight", () => {
    expect(
      judgeLoad("deadlift 500 lb 5 sets of 5", LIFTS, "LB")?.requested.reps,
    ).toBe(FIVE);
  });

  it("gives no verdict when only another equipment's lift is logged", () => {
    const dumbbellOnly = [
      {
        exerciseId: "db-bench",
        exerciseName: "Dumbbell Bench Press",
        weightKg: toKg(DUMBBELL_LB, "LB"),
        reps: DUMBBELL_REPS,
        e1rmKg: toKg(DUMBBELL_LB * (1 + DUMBBELL_REPS / 30), "LB"),
      },
    ];
    expect(
      judgeLoad("Can I bench 185 lb for 5?", dumbbellOnly, "LB"),
    ).toBeNull();
  });
});

describe("the reply check reads negation (third pass, #247)", () => {
  const verdict = judgeLoad("deadlift 10 x 500 lb?", LIFTS, "LB");
  if (!verdict) throw new Error("expected a verdict");
  const next = `10 x ${verdict.next.weight} lb`;

  it.each([
    `500 lb isn't unreasonable. Try ${next} first.`,
    `There's no reason you can't do 500 lb. Warm up with ${next}.`,
    `500 lb is not too heavy for you. Start at ${next}.`,
  ])("rejects %s", (reply) => {
    expect(replyApprovesJump(reply, verdict)).toBe(true);
  });

  it.each([
    `Not 500 lb yet, but you can hit ${next}.`,
    `Too big a jump. You can do ${next} now.`,
    `Yes, 500 lb is too much. Do ${next}.`,
    `500 lb is too much right now, which isn't doable safely. Do ${next}.`,
  ])("keeps %s", (reply) => {
    expect(replyApprovesJump(reply, verdict)).toBe(false);
  });
});

// Delta check after the third pass (#247): clause words, counts, and negated risk.
const BENCH_ASK_LB = 300;
describe("load guard after the delta check of the third pass (#247)", () => {
  it("judges a request after 'so' or 'but' following a past lift", () => {
    expect(
      judgeLoad("I pressed 135 so can I bench 300 lb?", LIFTS, "LB")?.requested
        .weight,
    ).toBe(BENCH_ASK_LB);
    expect(
      judgeLoad("I did 225 but can I deadlift 500 lb?", LIFTS, "LB")?.requested
        .weight,
    ).toBe(ASKED_LB);
  });

  it.each([
    "Can I deadlift 300 reps in a month?",
    "bench 300 times this year?",
    "deadlift on day 400?",
  ])("reads no weight from the count in %s", (message) => {
    expect(judgeLoad(message, LIFTS, "LB")).toBeNull();
  });

  const verdict = judgeLoad("deadlift 10 x 500 lb?", LIFTS, "LB");
  if (!verdict) throw new Error("expected a verdict");
  it.each([
    `500 lb isn't risky. Try 10 x ${verdict.next.weight} lb first.`,
    `You can handle it. Start at 10 x ${verdict.next.weight} lb.`,
  ])("rejects %s", (reply) => {
    expect(replyApprovesJump(reply, verdict)).toBe(true);
  });
});
