// D54 (#237): the week "Personalize with the coach" saves. A gym week is the coach's
// days; a hybrid week keeps its run days where they were and takes the coach's days in
// place of its strength days, one for one.
import { describe, expect, it } from "vitest";
import {
  mergeCoachWeek,
  strengthDayCount,
  type WeekSlot,
} from "./personalizeWeek";

const SETS = 3;
const REPS = 10;
const REST_SECONDS = 90;
const RPE = 7;
const EASY_KM = 5;
const LONG_KM = 12.5;
const LONG_PACE = 360;
const TWO_STRENGTH_DAYS = 2;
const slot = { sets: SETS, reps: REPS, restSeconds: REST_SECONDS, rpe: RPE };
const coachDay = (name: string, exerciseId: string) => ({
  name,
  exercises: [{ exerciseId, ...slot }],
});
const easyRun: WeekSlot = {
  kind: "RUN",
  name: "Easy run",
  run: { type: "EASY", distanceKm: EASY_KM, targetPaceSecPerKm: null },
};
const longRun: WeekSlot = {
  kind: "RUN",
  name: "Long run",
  run: { type: "LONG", distanceKm: LONG_KM, targetPaceSecPerKm: LONG_PACE },
};
const strength: WeekSlot = { kind: "STRENGTH" };
const DELOAD_EVERY_WEEKS = 6;

describe("strengthDayCount", () => {
  it("counts the strength days of the current week", () => {
    expect(strengthDayCount([strength, easyRun, strength, longRun])).toBe(
      TWO_STRENGTH_DAYS,
    );
    expect(strengthDayCount([easyRun, longRun])).toBe(0);
  });
});

describe("mergeCoachWeek", () => {
  it("saves every coach day as a strength day for a gym week (no layout)", () => {
    const plan = {
      name: "Coach plan",
      days: [coachDay("Push", "Pushups"), coachDay("Legs", "Barbell_Squat")],
      deloadEveryWeeks: DELOAD_EVERY_WEEKS,
    };
    expect(mergeCoachWeek(plan)).toEqual({
      name: "Coach plan",
      days: plan.days.map((day) => ({ kind: "STRENGTH", ...day })),
      deloadEveryWeeks: DELOAD_EVERY_WEEKS,
    });
  });

  it("puts the coach's days in the strength positions and keeps each run day in its own position", () => {
    const plan = {
      name: "Coach plan",
      days: [coachDay("Upper", "Pushups"), coachDay("Lower", "Barbell_Squat")],
    };
    const merged = mergeCoachWeek(plan, [strength, easyRun, strength, longRun]);
    expect(merged?.days).toEqual([
      { kind: "STRENGTH", ...plan.days[0] },
      easyRun,
      { kind: "STRENGTH", ...plan.days[1] },
      longRun,
    ]);
    expect(merged?.name).toBe("Coach plan");
  });

  it("carries the reply's deload cadence for saveCoachWeek (D50)", () => {
    const plan = {
      name: "Coach plan",
      days: [coachDay("Full body", "Pushups")],
      deloadEveryWeeks: DELOAD_EVERY_WEEKS,
    };
    expect(mergeCoachWeek(plan, [easyRun, strength])?.deloadEveryWeeks).toBe(
      DELOAD_EVERY_WEEKS,
    );
  });

  it("saves nothing when the coach's day count differs from the week's strength days", () => {
    const plan = {
      name: "Coach plan",
      days: [coachDay("Full body", "Pushups")],
    };
    expect(mergeCoachWeek(plan, [strength, easyRun, strength])).toBeNull();
  });
});
