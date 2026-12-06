// "What the coach remembers" on Your data (#84, D61, D62): the earlier pain reports, the
// preferences the user stated and the plan changes the coach reads on every turn, with one
// button that clears them all. The lines are the coach tools' own lines.
import { MEMORY_DAYS } from "@/lib/coach/tools/memoryWindow";

type CoachMemoryProps = {
  reports: string[];
  preferences: string[];
  planChanges: string[];
  clearAction: () => Promise<void>;
};

function MemoryList({ title, lines }: { title: string; lines: string[] }) {
  if (lines.length === 0) return null;
  return (
    <>
      <h3 className="mt-5 text-sm font-semibold">{title}</h3>
      <ul className="mt-2 divide-y divide-foreground/15 border-y border-foreground/15">
        {lines.map((line, i) => (
          // Two plan changes on one day can read the same, so the position keeps keys apart.
          <li key={`${i}-${line}`} className="py-3 text-sm">
            {line}
          </li>
        ))}
      </ul>
    </>
  );
}

export default function CoachMemory({
  reports,
  preferences,
  planChanges,
  clearAction,
}: CoachMemoryProps) {
  const empty = reports.length + preferences.length + planChanges.length === 0;
  return (
    <section className="mt-10" aria-labelledby="coach-memory">
      <h2 id="coach-memory" className="text-lg font-semibold">
        What the coach remembers
      </h2>
      <p className="mt-3 text-sm text-foreground/70">
        From the last {MEMORY_DAYS} days: pain or warning signs you reported,
        exercises or kinds of training you said you like or want to avoid, and
        when your plan changed. It keeps dates, areas and names from a fixed
        list, never your words. Your workouts and weigh-ins are read separately
        and are not cleared here, and the coach still reads your current
        chat&apos;s recent messages as the conversation so far.
      </p>
      {empty ? (
        <p role="status" className="mt-3 text-sm text-foreground/70">
          The coach remembers nothing from your chats or plans right now.
        </p>
      ) : (
        <>
          <MemoryList title="Pain and warning signs" lines={reports} />
          <MemoryList
            title="What you said you like or avoid"
            lines={preferences}
          />
          <MemoryList title="Plan changes" lines={planChanges} />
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
