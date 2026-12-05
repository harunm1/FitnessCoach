// Carrying a deload schedule over to a coach re-plan (D50, #226). "Personalize with the
// coach" saves a new plan; without this its week count would start again, so asking
// the coach every few weeks would put the deload off for ever.
import { cadenceOf, type DeloadSchedule } from "./deloadSchedule";

export type CarriedDeload = {
  deloadFrom?: Date;
  deloadEveryWeeks?: number;
  deloadSkippedWeek?: number | null;
};

// The columns the new plan takes from the old active plan, or nothing when there was
// none (the new plan's own creation then starts the count). `requested` is a cadence
// the coach's reply asked for (4 to 8, schema-checked): it may bring the deload sooner,
// never later.
export function carriedDeload(
  previous: DeloadSchedule | null,
  requested?: number,
): CarriedDeload {
  if (previous === null) {
    return requested === undefined ? {} : { deloadEveryWeeks: requested };
  }
  const current = cadenceOf(previous.deloadEveryWeeks);
  return {
    deloadFrom: previous.deloadFrom ?? previous.createdAt,
    deloadEveryWeeks:
      requested === undefined ? current : Math.min(requested, current),
    deloadSkippedWeek: previous.deloadSkippedWeek,
  };
}
