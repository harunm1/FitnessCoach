// Tests that a coach reply cannot remove or postpone a scheduled deload (D50, #226).
import { describe, expect, it } from "vitest";
import { planSchema } from "./schema";
import { verifyPlan, type LibraryExercise, type VerifyProfile } from "./verify";

const SETS = 3;
const REPS = 10;
const REST = 90;
const RPE = 7;
const SIX_WEEKS = 6;
const FOUR_WEEKS = 4;
const EIGHT_WEEKS = 8;
const NO_DELOAD = 0;
const TOO_RARE = 12;

const library = new Map<string, LibraryExercise>([
  [
    "pushup",
    {
      id: "pushup",
      equipment: "body only",
      primaryMuscles: ["chest"],
      secondaryMuscles: [],
    },
  ],
  [
    "squat_bw",
    {
      id: "squat_bw",
      equipment: "body only",
      primaryMuscles: ["quadriceps"],
      secondaryMuscles: [],
    },
  ],
]);

const profile: VerifyProfile = {
  daysPerWeek: 1,
  equipment: [],
  avoidMuscles: [],
  scheduledDeloadEveryWeeks: SIX_WEEKS,
};

const slot = (exerciseId: string) => ({
  exerciseId,
  sets: SETS,
  reps: REPS,
  restSeconds: REST,
  rpe: RPE,
});

const reply = (extra: Record<string, unknown> = {}) => ({
  name: "Coach week",
  days: [{ name: "Full body", exercises: [slot("pushup"), slot("squat_bw")] }],
  ...extra,
});

describe("the coach plan schema and deloads", () => {
  it("accepts a reply that says nothing about deloads (the rule keeps the schedule)", () => {
    expect(planSchema.safeParse(reply()).success).toBe(true);
  });

  it("accepts a cadence from 4 to 8 weeks", () => {
    expect(
      planSchema.safeParse(reply({ deloadEveryWeeks: FOUR_WEEKS })).success,
    ).toBe(true);
    expect(
      planSchema.safeParse(reply({ deloadEveryWeeks: EIGHT_WEEKS })).success,
    ).toBe(true);
  });

  it("rejects a reply that turns deloads off or spaces them out past 8 weeks", () => {
    expect(
      planSchema.safeParse(reply({ deloadEveryWeeks: NO_DELOAD })).success,
    ).toBe(false);
    expect(
      planSchema.safeParse(reply({ deloadEveryWeeks: null })).success,
    ).toBe(false);
    expect(
      planSchema.safeParse(reply({ deloadEveryWeeks: TOO_RARE })).success,
    ).toBe(false);
  });
});

describe("verifyPlan and the scheduled deload", () => {
  it("passes a reply with no cadence or the same cadence", () => {
    expect(verifyPlan(reply(), profile, library).ok).toBe(true);
    expect(
      verifyPlan(reply({ deloadEveryWeeks: SIX_WEEKS }), profile, library).ok,
    ).toBe(true);
  });

  it("passes a reply that brings the deload sooner", () => {
    expect(
      verifyPlan(reply({ deloadEveryWeeks: FOUR_WEEKS }), profile, library).ok,
    ).toBe(true);
  });

  it("rejects a reply that would push the scheduled deload back", () => {
    const result = verifyPlan(
      reply({ deloadEveryWeeks: EIGHT_WEEKS }),
      profile,
      library,
    );
    expect(result.ok).toBe(false);
    if (!result.ok) {
      // The problem names the deload. Matches "pushes the deload back" and
      // rejects "day 1: needs barbell" (https://regex101.com/?regex=deload&flags=i).
      expect(result.problems.join(" ")).toMatch(/deload/i);
    }
  });

  it("rejects a reply that turns the deload off, as a schema problem", () => {
    const result = verifyPlan(
      reply({ deloadEveryWeeks: NO_DELOAD }),
      profile,
      library,
    );
    expect(result.ok).toBe(false);
  });

  it("checks nothing about deloads for a caller with no schedule", () => {
    const noSchedule: VerifyProfile = {
      daysPerWeek: profile.daysPerWeek,
      equipment: [],
      avoidMuscles: [],
    };
    expect(
      verifyPlan(reply({ deloadEveryWeeks: EIGHT_WEEKS }), noSchedule, library)
        .ok,
    ).toBe(true);
  });
});
