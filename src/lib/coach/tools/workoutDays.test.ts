// The user's workout days for coach memory (D60, #84): finished workouts grouped by calendar day
// in the app's time zone, read for one user id only. Invented data only.
import { describe, expect, it } from "vitest";
import { dayKey } from "@/lib/progress/dates";
import {
  groupWorkoutDays,
  loadWorkoutDays,
  MEMORY_DAYS,
  memoryFromFor,
  type WorkoutRow,
} from "./workoutDays";

const NOW = new Date("2026-12-06T17:00:00Z");
const FIVE = 5;
const EIGHT = 8;
const BENCH_KG = 80;
const ROW_KG = 60;
const MEMORY_WINDOW = 120;
const DAY_MS = 86_400_000;

const rows: WorkoutRow[] = [
  {
    // 11 p.m. on 24 Oct in Toronto is 03:00 on 25 Oct in UTC.
    startedAt: new Date("2026-10-25T03:00:00Z"),
    sets: [
      { reps: FIVE, weightKg: BENCH_KG, exercise: { name: "Bench Press" } },
      { reps: EIGHT, weightKg: null, exercise: { name: "Push-up" } },
    ],
  },
  {
    startedAt: new Date("2026-10-24T14:00:00Z"),
    sets: [
      { reps: FIVE, weightKg: ROW_KG, exercise: { name: "Barbell Row" } },
      { reps: FIVE, weightKg: BENCH_KG, exercise: { name: "Bench Press" } },
    ],
  },
];

describe("groupWorkoutDays", () => {
  it("groups by the day in Toronto and merges each exercise's sets, in workout order", () => {
    expect(groupWorkoutDays(rows)).toEqual([
      {
        day: "2026-10-24",
        exercises: [
          {
            name: "Barbell Row",
            sets: [{ reps: FIVE, weightKg: ROW_KG }],
          },
          {
            name: "Bench Press",
            sets: [
              { reps: FIVE, weightKg: BENCH_KG },
              { reps: FIVE, weightKg: BENCH_KG },
            ],
          },
          { name: "Push-up", sets: [{ reps: EIGHT, weightKg: null }] },
        ],
      },
    ]);
  });
});

describe("loadWorkoutDays", () => {
  it("reads only this user's finished workouts in the last 120 days, oldest first", async () => {
    const calls: unknown[] = [];
    const db = {
      workout: {
        findMany: async (args: unknown) => {
          calls.push(args);
          return rows;
        },
      },
    };
    const days = await loadWorkoutDays(db, "user-a", NOW);
    expect(MEMORY_DAYS).toBe(MEMORY_WINDOW);
    expect(days.map((d) => d.day)).toEqual(["2026-10-24"]);
    expect(calls[0]).toMatchObject({
      where: {
        userId: "user-a",
        finishedAt: { not: null },
        startedAt: {
          gte: new Date(NOW.getTime() - MEMORY_WINDOW * DAY_MS),
          lte: NOW,
        },
      },
      orderBy: { startedAt: "asc" },
    });
  });
});

describe("the memory window (#259)", () => {
  it("starts memoryFrom on the first day the query covers whole", () => {
    const start = new Date(NOW.getTime() - MEMORY_WINDOW * DAY_MS);
    // The query starts at an instant inside that calendar day, so the first whole day is the next.
    expect(memoryFromFor(NOW)).toBe(dayKey(new Date(start.getTime() + DAY_MS)));
  });
});
