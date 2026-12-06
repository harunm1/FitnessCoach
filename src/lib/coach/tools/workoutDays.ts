// The user's workout days for coach memory (D60, #84): finished workouts of the last 120 days,
// grouped by calendar day in the app's time zone (as Progress), each exercise with its sets in
// workout order. Held in the coach context; only a day the message names reaches the prompt.
// Only this user's rows: the user id comes from the session, never from the message (D43).
import type { PrismaClient } from "@/generated/prisma/client";
import { dayKey } from "@/lib/progress/dates";
import type { DayExercise, WorkoutDay } from "../pastDay";
import { daysBefore } from "./period";

export const MEMORY_DAYS = 120;

// The first calendar day the query below covers whole. The query starts at an instant
// MEMORY_DAYS before now, part-way through a day, so that day is not claimed as read.
export const memoryFromFor = (now: Date) =>
  dayKey(daysBefore(MEMORY_DAYS - 1, now));

type StoredWeight = { toString(): string } | number | null;
export type WorkoutRow = {
  startedAt: Date;
  sets: { reps: number; weightKg: StoredWeight; exercise: { name: string } }[];
};

const kgOf = (weight: StoredWeight) =>
  weight === null ? null : Number(weight.toString());

// Adds one workout's sets to a day's exercises, keeping first-seen exercise order.
function addSets(exercises: DayExercise[], row: WorkoutRow): DayExercise[] {
  return row.sets.reduce((list, set) => {
    const entry = { reps: set.reps, weightKg: kgOf(set.weightKg) };
    const found = list.find((e) => e.name === set.exercise.name);
    return found
      ? list.map((e) => (e === found ? { ...e, sets: [...e.sets, entry] } : e))
      : [...list, { name: set.exercise.name, sets: [entry] }];
  }, exercises);
}

export function groupWorkoutDays(rows: WorkoutRow[]): WorkoutDay[] {
  const byDay = [...rows]
    .sort((a, b) => a.startedAt.getTime() - b.startedAt.getTime())
    .reduce((days, row) => {
      const day = dayKey(row.startedAt);
      return days.set(day, addSets(days.get(day) ?? [], row));
    }, new Map<string, DayExercise[]>());
  return [...byDay].map(([day, exercises]) => ({ day, exercises }));
}

export type WorkoutDaysDb = {
  workout: { findMany: (args: object) => Promise<WorkoutRow[]> };
};

export async function loadWorkoutDays(
  db: WorkoutDaysDb | Pick<PrismaClient, "workout">,
  userId: string,
  now: Date,
): Promise<WorkoutDay[]> {
  const rows = await (db as WorkoutDaysDb).workout.findMany({
    where: {
      userId,
      finishedAt: { not: null },
      startedAt: { gte: daysBefore(MEMORY_DAYS, now), lte: now },
    },
    orderBy: { startedAt: "asc" },
    select: {
      startedAt: true,
      sets: {
        orderBy: { setNumber: "asc" },
        select: {
          reps: true,
          weightKg: true,
          exercise: { select: { name: true } },
        },
      },
    },
  });
  return groupWorkoutDays(rows);
}
