// What a deload week changes (D50, #226). Strength days keep their exercises and reps
// with about half the sets; run days keep their type and pace with half the distance.
// Frequency stays the same (Rogerson et al. 2024; Bosquet et al. 2007). Pure: the
// stored plan is never changed, the lighter week is derived when it is shown.
import type { WeekDay } from "@/lib/coach/hybridWeek";
import { RUN_LIMITS, type PlanInput } from "@/lib/coach/schema";
import { halveSets } from "@/lib/programs/deload";

// Effort target for the week on the reps-in-reserve scale (D17): about 3 reps short of
// failure, against 6 to 9 normally. The plan stores no load, so the lighter weight is
// asked for through effort.
export const DELOAD_EFFORT_RPE_MAX = 7;
// RPE 10 is a set taken to failure, so RPE 7 leaves about 3 reps in reserve.
const RPE_AT_FAILURE = 10;
const DELOAD_REPS_IN_RESERVE = RPE_AT_FAILURE - DELOAD_EFFORT_RPE_MAX;

// How the lighter effort is asked for, shown under the reason (D50).
export const DELOAD_EFFORT_CUE = `Use a weight that leaves about ${DELOAD_REPS_IN_RESERVE} reps in the tank on every set.`;

// The one sentence the plan view shows on why (D50).
export const DELOAD_REASON =
  "A lighter week: half the sets and easier efforts, so your body recovers and you come back stronger next week.";

const HALF = 0.5;
const TENTHS = 10;

export const deloadSets = (sets: number): number => halveSets(sets);

// Half the distance to one decimal, never below the shortest run the verifier allows.
export const deloadRunKm = (km: number): number =>
  Math.max(RUN_LIMITS.distanceKm.min, Math.round(km * HALF * TENTHS) / TENTHS);

// A gym plan's days as week days, so one function lightens every kind of plan.
export const strengthDays = (plan: PlanInput): WeekDay[] =>
  plan.days.map((day) => ({ kind: "STRENGTH", ...day }));

export function deloadDays(days: WeekDay[]): WeekDay[] {
  return days.map((day) =>
    day.kind === "RUN"
      ? {
          ...day,
          run: { ...day.run, distanceKm: deloadRunKm(day.run.distanceKm) },
        }
      : {
          ...day,
          exercises: day.exercises.map((slot) => ({
            ...slot,
            sets: deloadSets(slot.sets),
          })),
        },
  );
}
