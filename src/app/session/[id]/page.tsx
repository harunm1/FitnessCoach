// /session/<id>: one workout and nothing else: its exercises with their sets, the rest
// timer and cues, and the bar with the clock and Finish. A missing, finished or another
// user's workout goes back to /session.
import Link from "next/link";
import { redirect } from "next/navigation";
import { weekdayLabel } from "@/lib/programs/weekdays";
import { prisma } from "@/lib/prisma";
import ExerciseCueDetails from "@/components/ExerciseCueDetails";
import ExerciseVideoLink from "@/components/ExerciseVideoLink";
import ExerciseCard from "@/components/session/ExerciseCard";
import ExerciseCoachInline from "@/components/session/ExerciseCoachInline";
import WorkoutCoachSheet from "@/components/session/WorkoutCoachSheet";
import { coachMuscleFor } from "@/lib/body-map/muscles";
import CheckInPanel from "@/components/session/CheckInPanel";
import DiscardWorkoutButton from "@/components/session/DiscardWorkoutButton";
import SessionSync from "@/components/session/SessionSync";
import WorkoutBar from "@/components/session/WorkoutBar";
import { latestLoggedAt } from "@/lib/workout/restRemaining";
import { loadPreviousSets } from "@/lib/workout/previousSets";
import { loadOpenWorkout } from "@/lib/workout/loadOpenWorkout";
import { parseWorkoutId, SESSION_LANDING } from "@/lib/workout/sessionPaths";
import { requireUser } from "@/lib/auth/session";
import { loadUnitPrefs } from "@/lib/units/prefs";
import { loadWorkingWeightsFor } from "@/lib/trainingProfile/load";
import { AccountTheme } from "@/components/auth/account-theme";
import { AppNav } from "@/components/nav/AppNav";
import theme from "@/components/theme/app-theme.module.css";
import { loadAvatarUrl } from "@/lib/photos/avatar";
import DeloadBanner from "@/components/session/DeloadBanner";
import { deloadStatus, skippableWeek } from "@/lib/plans/deloadSchedule";
import { deloadSets } from "@/lib/plans/deloadWeek";
import {
  parseReadiness,
  READINESS_NOTES,
  readinessSets,
  readinessSlots,
} from "@/lib/workout/readiness";

export const dynamic = "force-dynamic";

const ORDINAL_WIDTH = 2;

// One workout and nothing else (D46): its exercises in order with their sets, the rest
// timer and cues, and the bar fixed to the bottom with the clock, Pause and Finish.
export default async function WorkoutPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireUser();
  const workoutId = parseWorkoutId((await params).id);
  const workout =
    workoutId === null
      ? null
      : await loadOpenWorkout(prisma, user.id, workoutId);
  // A missing, finished or another user's workout all land on the landing.
  if (!workout?.planDay) redirect(SESSION_LANDING);

  const day = workout.planDay;
  // Deload weeks (D50): judged by when the workout started, so a workout begun in a
  // deload week keeps its lighter sets if it runs past midnight into the next week.
  const deload = workout.plan
    ? deloadStatus(workout.plan, workout.startedAt)
    : null;
  // The readiness check made at Start (D56): a deload week comes first, then the readiness
  // change is applied to the result. The stored plan is never changed.
  const readiness = parseReadiness(workout.readiness);
  const plannedSets = (sets: number) =>
    readinessSets(readiness, deload?.isDeload ? deloadSets(sets) : sets);
  const units = await loadUnitPrefs(user.id);
  const avatarUrl = await loadAvatarUrl(user.id);
  const workingWeights = await loadWorkingWeightsFor(
    prisma,
    user.id,
    day.exercises.map((slot) => slot.exerciseId),
  );
  const previousSets = await loadPreviousSets(
    prisma,
    user.id,
    day.exercises.map((slot) => slot.exerciseId),
  );
  const renderedAtIso = new Date().toISOString();
  const loggedByExercise = workout.sets.reduce(
    (grouped, set) =>
      grouped.set(set.exerciseId, [
        ...(grouped.get(set.exerciseId) ?? []),
        set,
      ]),
    new Map<string, typeof workout.sets>(),
  );

  // The exercises of this day as shown, and the ones the coach chat can be asked about (D66).
  const slots = readinessSlots(readiness, day.exercises);
  const coachExercises = slots.flatMap((slot) => {
    const muscle = coachMuscleFor(
      slot.exercise.primaryMuscles,
      slot.exercise.secondaryMuscles,
    );
    return muscle
      ? [{ id: slot.exerciseId, name: slot.exercise.name, muscle }]
      : [];
  });
  const coachMuscles = new Map(
    coachExercises.map((item) => [item.id, item.muscle]),
  );

  return (
    <AccountTheme
      // Bottom padding keeps the last card clear of the fixed bar.
      className={`${theme.appTheme} min-h-screen bg-background px-5 pt-8 pb-40 text-foreground sm:px-8 sm:pt-12`}
    >
      <div className={`mx-auto max-w-7xl ${theme.readablePage}`}>
        <AppNav
          current="session"
          name={user.name}
          avatarUrl={avatarUrl}
          actions={null}
        />

        <div className="mb-6">
          <p className="text-xs font-semibold tracking-[0.14em] text-foreground/60 uppercase">
            Workout in progress
          </p>
          <h1 className="mt-3 text-3xl font-semibold sm:text-4xl">
            {day.name}
          </h1>
          <p className="mt-2 text-xs text-foreground/60">
            {workout.plan?.name} · Day {day.dayIndex + 1}
            {day.weekdays.length > 0 ? ` · ${weekdayLabel(day.weekdays)}` : ""}
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-1">
            {coachExercises.length > 0 ? (
              <WorkoutCoachSheet exercises={coachExercises} />
            ) : (
              <Link
                className="inline-flex min-h-11 items-center text-sm underline underline-offset-4"
                href="/coach"
              >
                Ask the coach
              </Link>
            )}
            <DiscardWorkoutButton workoutId={workout.id} />
          </div>
        </div>

        {deload && workout.plan && (
          <DeloadBanner
            status={deload}
            canSkip={skippableWeek(workout.plan, new Date()) !== null}
          />
        )}
        {readiness && (
          <p className="m-0 mb-4 text-sm text-foreground/70" role="note">
            {READINESS_NOTES[readiness]}
          </p>
        )}
        <SessionSync userId={user.id} />
        <CheckInPanel workoutId={workout.id} />

        <section aria-label={`${day.name} exercises`}>
          <ol className="divide-y divide-foreground/15 border-y border-foreground/15">
            {slots.map((slot, index) => {
              const sets = loggedByExercise.get(slot.exerciseId) ?? [];
              return (
                <li className="grid gap-3 py-5" key={slot.id}>
                  <div className="flex items-baseline justify-between gap-3">
                    <div className="flex items-baseline gap-2">
                      <span className="font-mono text-xs text-foreground/50">
                        {String(index + 1).padStart(ORDINAL_WIDTH, "0")}
                      </span>
                      <h2 className="m-0 text-base font-semibold">
                        {slot.exercise.name}
                      </h2>
                    </div>
                    <p className="m-0 shrink-0 text-sm text-foreground/70">
                      {plannedSets(slot.sets)} × {slot.reps}
                      <span className="ml-2 text-xs text-foreground/50">
                        {slot.restSeconds}s rest
                      </span>
                    </p>
                  </div>
                  {slot.substitutionReason ? (
                    <p
                      className="m-0 text-xs font-medium text-foreground/70"
                      role="note"
                    >
                      Substitution: {slot.substitutionReason}
                    </p>
                  ) : null}
                  <p className="m-0 text-xs text-foreground/60 capitalize">
                    {slot.exercise.primaryMuscles.join(" · ")}
                    {slot.exercise.equipment && ` · ${slot.exercise.equipment}`}
                  </p>
                  <ExerciseCueDetails
                    exerciseName={slot.exercise.name}
                    cues={slot.exercise.cues}
                    commonMistakes={slot.exercise.commonMistakes}
                  />
                  <ExerciseVideoLink exerciseName={slot.exercise.name} />
                  {coachMuscles.has(slot.exerciseId) && (
                    <ExerciseCoachInline
                      exerciseId={slot.exerciseId}
                      exerciseName={slot.exercise.name}
                      muscle={coachMuscles.get(slot.exerciseId) ?? ""}
                    />
                  )}
                  <div>
                    <ExerciseCard
                      key={`${slot.exerciseId}-${units.weightUnit}`}
                      previous={previousSets.get(slot.exerciseId) ?? []}
                      primaryMuscle={slot.exercise.primaryMuscles[0] ?? null}
                      equipment={slot.exercise.equipment}
                      exerciseId={slot.exerciseId}
                      exerciseName={slot.exercise.name}
                      lastLoggedAtIso={
                        sets.length > 0
                          ? latestLoggedAt(sets).toISOString()
                          : null
                      }
                      plannedSets={plannedSets(slot.sets)}
                      restSeconds={slot.restSeconds}
                      serverNowIso={renderedAtIso}
                      serverSets={sets.map((set) => ({
                        id: set.id,
                        setNumber: set.setNumber,
                        reps: set.reps,
                        weightKg: set.weightKg?.toString() ?? null,
                        painDuringSession: set.painDuringSession,
                        painNextMorning: set.painNextMorning,
                      }))}
                      suggestedWeightKg={
                        workingWeights.get(slot.exerciseId) ?? null
                      }
                      targetReps={slot.reps}
                      workoutId={workout.id}
                      weightUnit={units.weightUnit}
                    />
                  </div>
                </li>
              );
            })}
          </ol>
        </section>

        <WorkoutBar
          workoutId={workout.id}
          bankedSeconds={workout.activeBankedSeconds}
          activeSinceIso={workout.activeSince?.toISOString() ?? null}
          lastSetAtIso={
            workout.sets.length > 0
              ? latestLoggedAt(workout.sets).toISOString()
              : null
          }
          serverNowIso={renderedAtIso}
        />
      </div>
    </AccountTheme>
  );
}
