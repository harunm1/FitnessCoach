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
// none (the new plan's own creation then starts the count).
export function carriedDeload(previous: DeloadSchedule | null): CarriedDeload {
  if (previous === null) return {};
  return {
    deloadFrom: previous.deloadFrom ?? previous.createdAt,
    deloadEveryWeeks: cadenceOf(previous.deloadEveryWeeks),
    deloadSkippedWeek: previous.deloadSkippedWeek,
  };
}
