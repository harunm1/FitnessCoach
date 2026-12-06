// The week "Personalize with the coach" saves (D54, #237). The coach writes strength
// days only (generatePlan, #58 note), so a hybrid week keeps its run days, unchanged and
// in their places, and takes the coach's days in place of its strength days, one for
// one. A gym week has no layout: every coach day is a strength day.
import type { WeekDay } from "./hybridWeek";
import type { PlanInput } from "./schema";

// One day of the user's current week: a strength day the coach will rewrite, or a run
// day that is carried over as it is.
export type WeekSlot = { kind: "STRENGTH" } | Extract<WeekDay, { kind: "RUN" }>;

export type CoachWeek = {
  name: string;
  days: WeekDay[];
  deloadEveryWeeks?: number;
};

export function strengthDayCount(layout: WeekSlot[]): number {
  return layout.filter((slot) => slot.kind === "STRENGTH").length;
}

// null when the coach's day count differs from the week's strength days: nothing is
// saved then, so no run day is lost and no strength day is left empty.
export function mergeCoachWeek(
  plan: PlanInput,
  layout?: WeekSlot[],
): CoachWeek | null {
  const coachDays = plan.days.map((day) => ({
    kind: "STRENGTH" as const,
    ...day,
  }));
  const base = { name: plan.name, deloadEveryWeeks: plan.deloadEveryWeeks };
  if (!layout) return { ...base, days: coachDays };
  if (strengthDayCount(layout) !== coachDays.length) return null;

  // The counts match, so each strength slot takes the next coach day, in order.
  const queue = [...coachDays];
  const days = layout
    .map((slot): WeekDay | undefined =>
      slot.kind === "RUN" ? slot : queue.shift(),
    )
    .filter((day): day is WeekDay => day !== undefined);
  return { ...base, days };
}
