// The deload week label on the plan view (D50, #226): what the week is, one plain
// sentence on why, and a way to skip it. Theme colour tokens only, so it reads in the
// light and the dark theme. Renders nothing in an ordinary week.
import { skipDeloadWeek } from "@/app/session/deloadActions";
import type { DeloadStatus } from "@/lib/plans/deloadSchedule";
import { DELOAD_EFFORT_CUE, DELOAD_REASON } from "@/lib/plans/deloadWeek";

// canSkip is false when the week shown is no longer the current deload week (a workout
// started in it and reopened later), where a skip would record nothing.
export default function DeloadBanner({
  status,
  canSkip = true,
}: {
  status: DeloadStatus;
  canSkip?: boolean;
}) {
  if (status.skipped) {
    return (
      <p className="mb-6 border-l-2 border-foreground/30 px-3 py-2 text-sm text-foreground/70">
        Deload skipped this week. Your next lighter week comes in{" "}
        {status.weeksUntilNext} weeks.
      </p>
    );
  }
  if (!status.isDeload) return null;
  return (
    <section
      aria-labelledby="deload-week-heading"
      className="mb-6 border border-foreground/20 bg-foreground/5 px-4 py-4"
    >
      <h2 className="m-0 text-base font-semibold" id="deload-week-heading">
        Deload week
      </h2>
      <p className="mt-1 mb-0 text-sm leading-6 text-foreground/80">
        {DELOAD_REASON}
      </p>
      <p className="mt-1 mb-0 text-sm text-foreground/70">
        {DELOAD_EFFORT_CUE}
      </p>
      {canSkip && (
        <form action={skipDeloadWeek} className="mt-3">
          <button
            className="min-h-11 text-sm underline underline-offset-4"
            type="submit"
          >
            Skip this deload
          </button>
        </form>
      )}
    </section>
  );
}
