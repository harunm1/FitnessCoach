// Own exercises from a Hevy import (D65, #281) on a real PostgreSQL: a title with no library
// match survives the import with all its sets as the importer's own exercise, a second
// upload adds nothing, another user never sees it, and deleting the owner removes it.
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/prisma", async () => {
  const { testDatabase } = await import("../helpers/database");
  return { prisma: testDatabase() };
});

import { prisma as db } from "@/lib/prisma";
import { SHARED_EXERCISES, sharedOrOwn } from "@/lib/exercises/visibility";
import { parseHevyCsv } from "@/lib/import/hevy";
import { saveImportKeepingOwn } from "@/lib/import/ownExercises";
import { loadProgramContext } from "@/lib/programs/context";

const prefix = `own-ex-${randomUUID()}`;
let sequence = 0;
const benchId = `${prefix}-bench`;
const DAYS_A_WEEK = 3;
// Every title in tests/fixtures/hevy-export.csv: the bench press is mapped below, and the
// rest (in name order, as the own rows are read back) are left unmatched.
const BENCH = "Bench Press (Barbell)";
const KEPT = ["Face Pull (Cable)", "Pull Up", "Zercher Carry"];

function athlete() {
  return db.user.create({
    data: {
      name: "Own exercise athlete",
      email: `${prefix}-${sequence++}@example.test`,
      emailVerified: true,
      profile: {
        create: {
          goal: "STRENGTH",
          level: "BEGINNER",
          daysPerWeek: DAYS_A_WEEK,
          equipment: ["body only"],
        },
      },
    },
  });
}

function fixtureWorkouts() {
  const parsed = parseHevyCsv(
    readFileSync("tests/fixtures/hevy-export.csv", "utf8"),
  );
  if (!parsed.ok) throw new Error(parsed.error);
  return parsed.workouts;
}

// The file's sets per title, so a kept title can be checked set for set.
function setsInFile(title: string) {
  return fixtureWorkouts().flatMap((workout) =>
    workout.sets.filter((set) => set.exerciseTitle === title),
  ).length;
}

beforeAll(async () => {
  await db.exercise.create({
    data: {
      id: benchId,
      name: `${prefix} bench`,
      level: "BEGINNER",
      category: "strength",
      equipment: "body only",
      primaryMuscles: ["chest"],
      secondaryMuscles: [],
      instructions: [],
      images: [],
      cues: [],
      commonMistakes: [],
    },
  });
});

// Users first: their workouts, sets and own exercises go with them.
afterAll(async () => {
  await db.user.deleteMany({ where: { email: { startsWith: prefix } } });
  await db.exercise.deleteMany({ where: { id: benchId } });
  await db.$disconnect();
});

describe("own exercises from an import on PostgreSQL", () => {
  it("keeps every unmatched title with all its sets, and a second upload adds nothing", async () => {
    const owner = await athlete();
    const workouts = fixtureWorkouts();
    const save = () =>
      db.$transaction((tx) =>
        saveImportKeepingOwn(
          tx,
          owner.id,
          workouts,
          { [BENCH]: benchId },
          KEPT,
        ),
      );

    const first = await save();
    expect(first.keptAsOwn).toEqual(KEPT);
    expect(first.result.skippedSets).toBe(0);

    const own = await db.exercise.findMany({
      where: { ownerId: owner.id },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    });
    expect(own.map((exercise) => exercise.name)).toEqual(KEPT);
    const stored = await Promise.all(
      own.map((exercise) =>
        db.setLog.count({
          where: { exerciseId: exercise.id, workout: { userId: owner.id } },
        }),
      ),
    );
    expect(stored).toEqual(own.map((exercise) => setsInFile(exercise.name)));

    const setsBefore = await db.setLog.count({
      where: { workout: { userId: owner.id } },
    });
    const second = await save();
    expect(second.result).toMatchObject({ imported: 0, repairedSets: 0 });
    expect(await db.exercise.count({ where: { ownerId: owner.id } })).toBe(
      KEPT.length,
    );
    expect(
      await db.setLog.count({ where: { workout: { userId: owner.id } } }),
    ).toBe(setsBefore);
  });

  it("never shows user A's own exercise to user B, in the filters or the program loader", async () => {
    const userA = await athlete();
    const userB = await athlete();
    await db.$transaction((tx) =>
      saveImportKeepingOwn(
        tx,
        userA.id,
        fixtureWorkouts(),
        { [BENCH]: benchId },
        KEPT,
      ),
    );
    const ownIdsOfA = (
      await db.exercise.findMany({
        where: { ownerId: userA.id },
        select: { id: true },
      })
    ).map((exercise) => exercise.id);
    expect(ownIdsOfA).toHaveLength(KEPT.length);

    const idsFor = async (where: object) =>
      (await db.exercise.findMany({ where, select: { id: true } })).map(
        (exercise) => exercise.id,
      );
    const seenByB = await idsFor(sharedOrOwn(userB.id));
    const shared = await idsFor(SHARED_EXERCISES);
    const seenByA = await idsFor(sharedOrOwn(userA.id));
    const ofA = (ids: string[] | undefined) =>
      (ids ?? []).filter((id) => ownIdsOfA.includes(id));
    expect(ofA(seenByB)).toEqual([]);
    expect(ofA(shared)).toEqual([]);
    expect(ofA(seenByA).sort()).toEqual([...ownIdsOfA].sort());
    expect(seenByB).toContain(benchId);

    const programForB = await loadProgramContext(userB.id);
    const programForA = await loadProgramContext(userA.id);
    expect(programForB?.library).toBeDefined();
    expect(ofA(programForB?.library.map((e) => e.id))).toEqual([]);
    // Plans are built from the shared library only, even for the owner.
    expect(ofA(programForA?.library.map((e) => e.id))).toEqual([]);
  });

  it("deletes the owner's exercises with the owner", async () => {
    const owner = await athlete();
    await db.$transaction((tx) =>
      saveImportKeepingOwn(
        tx,
        owner.id,
        fixtureWorkouts(),
        { [BENCH]: benchId },
        KEPT,
      ),
    );
    await db.user.delete({ where: { id: owner.id } });
    expect(await db.exercise.count({ where: { ownerId: owner.id } })).toBe(0);
  });
});
