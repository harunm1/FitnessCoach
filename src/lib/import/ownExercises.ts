// A Hevy title that matches no library exercise, and that the user did not map, is kept as
// the importer's own exercise (D65, #281), so its sets are saved instead of dropped. The row
// id is derived from the owner and the exact title: the same title on a later upload finds
// the same row, and two titles that look alike never share one.
import { createHash } from "node:crypto";
import type { Prisma } from "@/generated/prisma/client";
import type { ImportWorkout } from "./hevy";
import { saveImport, type ImportResult } from "./save";

const HASH_CHARS = 16;

type OwnExerciseDb = {
  exercise: {
    createMany(args: {
      data: Prisma.ExerciseCreateManyInput[];
      skipDuplicates: boolean;
    }): Promise<unknown>;
  };
};

export function ownExerciseId(userId: string, title: string): string {
  const hash = createHash("sha256").update(title).digest("hex");
  return `own_${userId}_${hash.slice(0, HASH_CHARS)}`;
}

// One row per distinct title. No muscles, cues or images: nothing to plan or coach from,
// which is why plan and coach reads keep to the shared library (visibility.ts).
export function ownExerciseRows(
  userId: string,
  titles: string[],
): Prisma.ExerciseCreateManyInput[] {
  return [...new Set(titles)].map((title) => ({
    id: ownExerciseId(userId, title),
    name: title,
    ownerId: userId,
    level: "BEGINNER",
    category: "strength",
    equipment: null,
    primaryMuscles: [],
    secondaryMuscles: [],
    instructions: [],
    images: [],
    cues: [],
    commonMistakes: [],
  }));
}

// Unmatched titles the user did not map to a library exercise. Own keys only, so a title
// like "constructor" is not found on Object.prototype.
export function titlesToKeep(
  unmatched: string[],
  chosen: Record<string, string>,
): string[] {
  return unmatched.filter((title) => !Object.hasOwn(chosen, title));
}

// Saves the own rows (a first upload's rows are skipped) and maps each title to its row.
export async function keepAsOwn(
  db: OwnExerciseDb,
  userId: string,
  titles: string[],
): Promise<Record<string, string>> {
  if (titles.length === 0) return {};
  const data = ownExerciseRows(userId, titles);
  await db.exercise.createMany({ data, skipDuplicates: true });
  return Object.fromEntries(titles.map((t) => [t, ownExerciseId(userId, t)]));
}

// The import's save step: the user's choices, the own rows for every title left, then
// saveImport with one mapping, all inside the caller's transaction.
export async function saveImportKeepingOwn(
  db: Prisma.TransactionClient,
  userId: string,
  workouts: ImportWorkout[],
  chosen: Record<string, string>,
  unmatched: string[],
): Promise<{
  result: ImportResult;
  keptAsOwn: string[];
  mapping: Record<string, string>;
}> {
  const keptAsOwn = titlesToKeep(unmatched, chosen);
  const own = await keepAsOwn(db, userId, keptAsOwn);
  const mapping = { ...chosen, ...own };
  const result = await saveImport(db, userId, workouts, mapping);
  return { result, keptAsOwn, mapping };
}
