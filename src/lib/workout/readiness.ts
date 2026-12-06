// The readiness check before a strength session (D56, #91): "tired", "sore" or "short on
// time" lowers the session in code. Pure: the stored plan is never changed, the lighter
// session is derived when the workout is shown, as a deload week is (D50). The set and
// exercise counts are our choice, not sourced numbers (D56).
export const READINESS_LEVELS = ["TIRED", "SORE", "SHORT_ON_TIME"] as const;
export type Readiness = (typeof READINESS_LEVELS)[number];

// Effort target for a tired or sore day on the reps-in-reserve scale (D17): about 3 reps
// short of failure, the same cue as a deload week (D50).
export const READINESS_RPE_MAX = 7;
const MIN_SETS_WHEN_TIRED = 2;
const HALF = 2;

export const READINESS_LABELS: Record<Readiness, string> = {
  TIRED: "Tired",
  SORE: "Sore",
  SHORT_ON_TIME: "Short on time",
};

// One sentence per level, shown on the workout page so the change is never silent.
export const READINESS_NOTES: Record<Readiness, string> = {
  TIRED: `Lowered for a tired day: one set fewer on exercises with three or more sets, and an effort of RPE ${READINESS_RPE_MAX} at most.`,
  SORE: `Lowered for a sore day: the same sets, with an effort of RPE ${READINESS_RPE_MAX} at most. Skip any exercise that hurts.`,
  SHORT_ON_TIME:
    "Shortened for a day with little time: the first half of today's exercises, with all their sets.",
};

export function parseReadiness(value: unknown): Readiness | null {
  return READINESS_LEVELS.find((level) => level === value) ?? null;
}

// Tired: one set off an exercise with three or more, never below two.
export function readinessSets(level: Readiness | null, sets: number): number {
  if (level !== "TIRED" || sets <= MIN_SETS_WHEN_TIRED) return sets;
  return sets - 1;
}

// Short on time: the first half of the exercises, rounded up, in plan order (a plan
// lists its main lifts first).
export function readinessSlots<T>(level: Readiness | null, slots: T[]): T[] {
  if (level !== "SHORT_ON_TIME") return slots;
  return slots.slice(0, Math.ceil(slots.length / HALF));
}

// Tired and sore days ask for an easier effort; a short day does not.
export const readinessCapsEffort = (level: Readiness | null): boolean =>
  level === "TIRED" || level === "SORE";
