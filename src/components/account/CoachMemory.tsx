// "What the coach remembers" on Your data (#84, D61): the earlier pain reports the coach reads
// on every turn, with a button that clears them. The lines are the coach tool's own lines.
import { EARLIER_REPORT_DAYS } from "@/lib/coach/tools/earlierReports";

type CoachMemoryProps = {
  reports: string[];
  clearAction: () => Promise<void>;
};

export default function CoachMemory({
  reports,
  clearAction,
}: CoachMemoryProps) {
  return (
    <section className="mt-10" aria-labelledby="coach-memory">
      <h2 id="coach-memory" className="text-lg font-semibold">
        What the coach remembers
      </h2>
      <p className="mt-3 text-sm text-foreground/70">
        Pain or warning signs you reported to the coach in the last{" "}
        {EARLIER_REPORT_DAYS} days, so it checks on that area before suggesting
        load. It keeps the date and the area, never your words. Your workouts
        and weigh-ins are read separately and are not cleared here, and the
        coach still reads your current chat&apos;s recent messages as the
        conversation so far.
      </p>
      {reports.length === 0 ? (
        <p role="status" className="mt-3 text-sm text-foreground/70">
          The coach remembers no pain reports right now.
        </p>
      ) : (
        <>
          <ul className="mt-3 divide-y divide-foreground/15 border-y border-foreground/15">
            {reports.map((line) => (
              <li key={line} className="py-3 text-sm">
                {line}
              </li>
            ))}
          </ul>
          <form action={clearAction} className="mt-4">
            <button
              type="submit"
              className="min-h-11 border border-foreground/60 px-4 text-sm font-semibold transition-opacity hover:opacity-85"
            >
              Clear what the coach remembers
            </button>
          </form>
        </>
      )}
    </section>
  );
}
