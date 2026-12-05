import Link from "next/link";
import { minutesLabel } from "@/lib/workout/duration";
import type { ExerciseGroup } from "@/lib/progress/view";
import {
  formatDistance,
  formatPace,
  formatWeight,
  STORED_UNITS,
  type DistanceUnit,
  type UnitPrefs,
} from "@/lib/units/convert";

export type DayWorkout = {
  id: number;
  name: string;
  startTime: string | null; // "6:00 PM"; null for a run logged by hand (D27)
  minutes: number | null; // null: left open, not timed (B1)
  exercises: ExerciseGroup[];
  run: { distanceKm: number; seconds: number; time: string } | null;
  imported?: boolean; // read from another app's export, not logged in the app (#131)
};

// " · 6:00 min/km", or nothing when the run has no usable pace.
function paceSuffix(run: NonNullable<DayWorkout["run"]>, unit: DistanceUnit) {
  const pace = formatPace(run.distanceKm, run.seconds, unit);
  return pace === null ? "" : ` · ${pace}`;
}

type DayDetailsProps = {
  dayLabel: string | null; // "Sunday, November 8"; null when no day is selected
  workouts: DayWorkout[];
  units?: UnitPrefs; // what the user chose (D30); the numbers are stored in kg and km
};

// Everything logged on the selected day (#16): each workout's name and length, its
// sets grouped by exercise, the run if one was logged, and a link to its full page (D29).
export default function DayDetails({
  dayLabel,
  workouts,
  units = STORED_UNITS,
}: DayDetailsProps) {
  if (!dayLabel) {
    return (
      <p className="m-0 text-sm text-foreground/60">
        Tap a day in the calendar to see its workout.
      </p>
    );
  }
  return (
    <section aria-labelledby="day-title">
      <h2 className="m-0 text-lg font-semibold" id="day-title">
        {dayLabel}
      </h2>
      {workouts.length === 0 ? (
        <p className="mt-2 mb-0 text-sm text-foreground/60">
          No workout this day.
        </p>
      ) : (
        <ul className="mt-3 grid gap-4 p-0">
          {workouts.map((workout) => (
            <li
              className="list-none border border-foreground/15 p-4"
              key={workout.id}
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="m-0 text-base font-semibold">
                  {workout.name}
                  {workout.imported && (
                    <span className="ml-2 border border-foreground/30 px-1.5 py-0.5 text-[10px] font-semibold tracking-wide uppercase">
                      Imported
                    </span>
                  )}
                </h3>
                <p className="m-0 text-xs text-foreground/60">
                  {workout.startTime && `${workout.startTime} · `}
                  {minutesLabel(workout.minutes)}
                </p>
              </div>
              {workout.run && (
                <p className="mt-2 mb-0 text-sm">
                  Run:{" "}
                  {formatDistance(workout.run.distanceKm, units.distanceUnit)}{" "}
                  in {workout.run.time}
                  {paceSuffix(workout.run, units.distanceUnit)}
                </p>
              )}
              {workout.exercises.length > 0 && (
                <ul className="mt-3 grid gap-2 p-0">
                  {workout.exercises.map((exercise) => (
                    <li className="list-none text-sm" key={exercise.name}>
                      <span className="font-medium">{exercise.name}</span>
                      <span className="block text-xs text-foreground/60">
                        {exercise.sets
                          .map(
                            (set) =>
                              `${set.reps} reps${set.weightKg === null ? "" : ` × ${formatWeight(set.weightKg, units.weightUnit)}`}`,
                          )
                          .join(" · ")}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
              <Link
                className="mt-3 inline-flex min-h-11 items-center text-sm font-medium underline"
                href={`/history/${workout.id}`}
              >
                Open {workout.name}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
