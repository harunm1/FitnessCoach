// Which file titles a saved workout already holds, whatever exercise they were saved under
// (#281 verifier finding): a title mapped to a library exercise on one upload and kept as the
// user's own on the next must not be added twice.
import { describe, expect, it } from "vitest";
import { titlesAlreadyStored } from "./storedSets";

// Sets as [reps, weightKg] in order, written "repsxkg" and space-separated; "10xbw" is a
// body-weight set (no weight).
type Shape = [number, number | null];
const shapes = (text: string): Shape[] =>
  text.split(" ").map((set) => {
    const [reps, kg] = set.split("x");
    return [Number(reps), kg === "bw" ? null : Number(kg)];
  });
const FACE_PULL = shapes("15x20 14x20");
const CARRY = shapes("12x60");
const CURL = shapes("10x10");
const PULL_UP = shapes("10xbw");
const ROW_KG = "62.5";
const ROW = shapes(`8x${ROW_KG}`);

const inFile = (exerciseTitle: string, shapes: Shape[]) =>
  shapes.map(([reps, weightKg], index) => ({
    exerciseTitle,
    setNumber: index + 1,
    reps,
    weightKg,
    rpe: null,
  }));
const stored = (exerciseId: string, shapes: Shape[]) =>
  shapes.map(([reps, weightKg], index) => ({
    exerciseId,
    setNumber: index + 1,
    reps,
    weightKg: weightKg as number | string | null,
  }));

describe("titlesAlreadyStored", () => {
  it("finds a title saved under another exercise by its sets, in order", () => {
    const covered = titlesAlreadyStored(
      inFile("Face Pull", FACE_PULL),
      stored("face", FACE_PULL).reverse(),
    );
    expect([...covered]).toEqual(["Face Pull"]);
  });

  it("does not count a title whose sets differ from every stored exercise", () => {
    const covered = titlesAlreadyStored(
      inFile("Zercher Carry", CARRY),
      stored("face", FACE_PULL),
    );
    expect(covered.size).toBe(0);
  });

  it("uses each stored exercise for one title only", () => {
    const covered = titlesAlreadyStored(
      [...inFile("Curl A", CURL), ...inFile("Curl B", CURL)],
      stored("curl", CURL),
    );
    expect([...covered]).toEqual(["Curl A"]);
  });

  it("compares body-weight sets, and reads a stored decimal weight as a number", () => {
    const decimalRow = stored("row", ROW).map((set) => ({
      ...set,
      weightKg: ROW_KG,
    }));
    const covered = titlesAlreadyStored(
      [...inFile("Pull Up", PULL_UP), ...inFile("Row", ROW)],
      [...stored("pullups", PULL_UP), ...decimalRow],
    );
    expect([...covered].sort()).toEqual(["Pull Up", "Row"]);
  });

  // Decimal(6,2) prints trailing zeros, and Prisma hands back a Decimal object.
  it("matches a stored weight written with trailing zeros or as an object", () => {
    const asObject = { toString: () => "20.00" };
    const covered = titlesAlreadyStored(inFile("Face Pull", FACE_PULL), [
      ...stored("face", FACE_PULL).map((set) => ({
        ...set,
        weightKg: asObject,
      })),
    ]);
    expect([...covered]).toEqual(["Face Pull"]);
  });
});
