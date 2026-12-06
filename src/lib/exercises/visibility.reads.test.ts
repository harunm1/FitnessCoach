// Guard for D65 (#281): every read of the exercise table in the app names one of the two
// visibility filters, so a user's own exercise never reaches another user through a read
// that forgot it. A new unfiltered read fails here with its file and line.
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = join(process.cwd(), "src");
const SKIPPED_DIRS = new Set(["generated", "node_modules"]);
// How far after the call the filter must appear: one Prisma argument object.
const CALL_WINDOW = 400;

const EXERCISE_READ =
  // A read call on the exercise model.
  // Matches "prisma.exercise.findMany(" and "db.exercise.findUnique("; rejects "planExercise.findMany(".
  // Tester: https://regex101.com/?regex=%5Cb%5Cw%2B%5C.exercise%5C.%28findMany%7CfindFirst%7CfindUnique%7CfindFirstOrThrow%7CfindUniqueOrThrow%7Ccount%29%5C%28&testString=prisma.exercise.findMany%28
  /\b\w+\.exercise\.(findMany|findFirst|findUnique|findFirstOrThrow|findUniqueOrThrow|count)\(/g;

// A test or story file, which may read the table freely.
// Matches "page.test.tsx" and "save.test.ts"; rejects "save.ts".
// Tester: https://regex101.com/?regex=%5C.test%5C.tsx%3F%24&testString=page.test.tsx
const TEST_FILE = /\.test\.tsx?$/;

// A TypeScript source file.
// Matches "actions.ts" and "page.tsx"; rejects "README.md".
// Tester: https://regex101.com/?regex=%5C.tsx%3F%24&testString=page.tsx
const SOURCE_FILE = /\.tsx?$/;

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      return SKIPPED_DIRS.has(entry.name) ? [] : sourceFiles(path);
    }
    return SOURCE_FILE.test(entry.name) && !TEST_FILE.test(entry.name)
      ? [path]
      : [];
  });
}

function unfilteredReads(): string[] {
  return sourceFiles(ROOT).flatMap((file) => {
    const text = readFileSync(file, "utf8");
    return [...text.matchAll(EXERCISE_READ)]
      .filter((match) => {
        const call = text.slice(match.index, match.index + CALL_WINDOW);
        return (
          !call.includes("SHARED_EXERCISES") && !call.includes("sharedOrOwn(")
        );
      })
      .map((match) => {
        const line = text.slice(0, match.index).split("\n").length;
        return `${relative(process.cwd(), file)}:${line}`;
      });
  });
}

describe("exercise reads", () => {
  it("finds the reads it is meant to guard", () => {
    const reads = sourceFiles(ROOT).flatMap((file) => [
      ...readFileSync(file, "utf8").matchAll(EXERCISE_READ),
    ]);
    expect(reads.length).toBeGreaterThan(0);
  });

  it("every read names SHARED_EXERCISES or sharedOrOwn", () => {
    expect(unfilteredReads()).toEqual([]);
  });
});
