// Tests for what a deload week changes (D50, #226), one case per kind of plan: the
// rule-based starter, a running plan, a hybrid week, a program template and a coach plan.
import { describe, expect, it } from "vitest";
import { buildDefaultPlan } from "@/lib/coach/defaultPlan";
import { buildHybridWeek, type WeekDay } from "@/lib/coach/hybridWeek";
import { buildRunningPlan } from "@/lib/coach/runningPlan";
import type { PlanInput } from "@/lib/coach/schema";
import type { CategorisedExercise } from "@/lib/coach/verify";
import { getTemplate } from "@/lib/programs/templates";
import {
  DELOAD_EFFORT_CUE,
  DELOAD_EFFORT_RPE_MAX,
  DELOAD_REASON,
  deloadDays,
  deloadRunKm,
  deloadSets,
  strengthDays,
} from "./deloadWeek";

const FIVE_SETS = 5;
const THREE_SETS = 3;
const ONE_SET = 1;
const TEN_KM = 10;
const FIVE_KM = 5;
const SEVEN_POINT_THREE_KM = 7.3;
const THREE_POINT_SEVEN_KM = 3.7;
const ONE_KM = 1;
const ONE_POINT_FIVE_KM = 1.5;
const LOWEST_TARGET_RPE = 6;
const TOP_TARGET_RPE = 9;
const FOUR_DAYS = 4;
const THREE_DAYS = 3;
const TWENTY_KM = 20;
const EASY_PACE = 360;
const REST_SECONDS = 90;
const REPS_IN_RESERVE = 3;

const MUSCLES = [
  "quadriceps",
  "chest",
  "middle back",
  "shoulders",
  "triceps",
  "hamstrings",
  "glutes",
  "abdominals",
  "lats",
  "biceps",
];
const library: CategorisedExercise[] = MUSCLES.map((m) => ({
  id: m.replace(" ", "_"),
  category: "strength",
  equipment: "body only",
  primaryMuscles: [m],
  secondaryMuscles: [],
}));

const runProfile = {
  activityLevel: "ACTIVE" as const,
  lastWeekKm: TWENTY_KM,
  easyPaceSecPerKm: EASY_PACE,
};

// Every strength slot has half its sets (rounded up) and the same reps; every run has
// half its distance; names, order and kinds are kept.
function expectDeloaded(normal: WeekDay[], deload: WeekDay[]) {
  expect(deload).toHaveLength(normal.length);
  deload.forEach((day, i) => {
    const before = normal[i];
    expect(day.kind).toBe(before.kind);
    expect(day.name).toBe(before.name);
    if (day.kind === "RUN" && before.kind === "RUN") {
      expect(day.run.type).toBe(before.run.type);
      expect(day.run.targetPaceSecPerKm).toBe(before.run.targetPaceSecPerKm);
      expect(day.run.distanceKm).toBe(deloadRunKm(before.run.distanceKm));
      expect(day.run.distanceKm).toBeLessThan(before.run.distanceKm + ONE_KM);
    }
    if (day.kind === "STRENGTH" && before.kind === "STRENGTH") {
      expect(day.exercises.map((s) => s.exerciseId)).toEqual(
        before.exercises.map((s) => s.exerciseId),
      );
      day.exercises.forEach((slot, j) => {
        expect(slot.sets).toBe(deloadSets(before.exercises[j].sets));
        expect(slot.reps).toBe(before.exercises[j].reps);
        expect(slot.restSeconds).toBe(before.exercises[j].restSeconds);
      });
    }
  });
}

describe("deloadSets", () => {
  it("halves the sets, rounded up, so no exercise drops to zero", () => {
    expect(deloadSets(FIVE_SETS)).toBe(THREE_SETS);
    expect(deloadSets(ONE_SET)).toBe(ONE_SET);
  });
});

describe("deloadRunKm", () => {
  it("halves the distance to one decimal", () => {
    expect(deloadRunKm(TEN_KM)).toBe(FIVE_KM);
    expect(deloadRunKm(SEVEN_POINT_THREE_KM)).toBe(THREE_POINT_SEVEN_KM);
  });

  it("never goes below the 1 km shortest run", () => {
    expect(deloadRunKm(ONE_POINT_FIVE_KM)).toBe(ONE_KM);
    expect(deloadRunKm(ONE_KM)).toBe(ONE_KM);
  });
});

describe("the deload effort target", () => {
  it("tells the user to stop about 3 reps short of failure (RPE 7)", () => {
    expect(DELOAD_EFFORT_CUE).toContain(`${REPS_IN_RESERVE} reps`);
  });

  it("sits inside the coach's 6 to 9 range, below its top", () => {
    expect(DELOAD_EFFORT_RPE_MAX).toBeGreaterThanOrEqual(LOWEST_TARGET_RPE);
    expect(DELOAD_EFFORT_RPE_MAX).toBeLessThan(TOP_TARGET_RPE);
  });

  it("explains the week in one plain sentence", () => {
    // One sentence: no full stop until the end. Matches "A lighter week." and
    // rejects "A lighter week. Rest." (https://regex101.com/?regex=%5E%5B%5E.%5D%2B%5C.%24).
    expect(DELOAD_REASON).toMatch(/^[^.]+\.$/);
    // Names the week plainly. Matches "A lighter week" and rejects "A deload".
    expect(DELOAD_REASON).toMatch(/lighter week/i);
  });
});

describe("deloadDays, one case per kind of plan", () => {
  it("lightens the rule-based starter plan (no model call)", () => {
    const plan = buildDefaultPlan(
      { daysPerWeek: THREE_DAYS, equipment: [], avoidMuscles: [] },
      library,
    );
    const normal = strengthDays(plan);
    expectDeloaded(normal, deloadDays(normal));
  });

  it("lightens a running plan", () => {
    const plan = buildRunningPlan({
      ...runProfile,
      runDaysPerWeek: THREE_DAYS,
    });
    const normal: WeekDay[] = plan.days.map((d) => ({ kind: "RUN", ...d }));
    expectDeloaded(normal, deloadDays(normal));
  });

  it("lightens both sides of a hybrid week", () => {
    const week = buildHybridWeek(
      {
        ...runProfile,
        daysPerWeek: FOUR_DAYS,
        goal: "GENERAL_FITNESS",
        trainingMode: "BOTH",
        equipment: [],
        avoidMuscles: [],
      },
      library,
    );
    expect(new Set(week.days.map((d) => d.kind))).toEqual(
      new Set(["STRENGTH", "RUN"]),
    );
    expectDeloaded(week.days, deloadDays(week.days));
  });

  it("lightens a program template's week", () => {
    const template = getTemplate("upper-lower-4");
    expect(template).toBeDefined();
    const plan: PlanInput = {
      name: template!.name,
      days: template!.days.map((d) => ({
        name: d.name,
        exercises: d.exercises.map((s) => ({ ...s, rpe: LOWEST_TARGET_RPE })),
      })),
    };
    const normal = strengthDays(plan);
    expectDeloaded(normal, deloadDays(normal));
  });

  it("lightens a coach plan", () => {
    const coach: PlanInput = {
      name: "Coach week",
      days: [
        {
          name: "Full body",
          exercises: [
            {
              exerciseId: "chest",
              sets: FIVE_SETS,
              reps: TEN_KM,
              restSeconds: REST_SECONDS,
              rpe: TOP_TARGET_RPE,
            },
            {
              exerciseId: "lats",
              sets: ONE_SET,
              reps: TEN_KM,
              restSeconds: REST_SECONDS,
              rpe: TOP_TARGET_RPE,
            },
          ],
        },
      ],
    };
    const normal = strengthDays(coach);
    expectDeloaded(normal, deloadDays(normal));
  });

  it("does not change the plan it was given", () => {
    const plan = buildDefaultPlan(
      { daysPerWeek: THREE_DAYS, equipment: [], avoidMuscles: [] },
      library,
    );
    const normal = strengthDays(plan);
    const copy = structuredClone(normal);
    deloadDays(normal);
    expect(normal).toEqual(copy);
  });
});
