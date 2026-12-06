import { describe, expect, it } from "vitest";
import {
  coachMuscleFor,
  findExercisesForMuscle,
  type BodyMapExercise,
} from "./muscles";

const exercises: BodyMapExercise[] = [
  {
    id: "row",
    name: "Barbell Row",
    equipment: "barbell",
    primaryMuscles: ["middle back"],
    secondaryMuscles: ["biceps"],
    instructions: [],
  },
  {
    id: "curl",
    name: "Bicep Curl",
    equipment: "dumbbell",
    primaryMuscles: ["biceps"],
    secondaryMuscles: [],
    instructions: [],
  },
  {
    id: "pull-up",
    name: "Pull-Up",
    equipment: "body only",
    primaryMuscles: ["lats"],
    secondaryMuscles: ["Biceps"],
    instructions: [],
  },
];

describe("findExercisesForMuscle", () => {
  it("matches primary and secondary muscles case-insensitively", () => {
    expect(
      findExercisesForMuscle("BICEPS", exercises).map(({ id }) => id),
    ).toEqual(["curl", "row", "pull-up"]);
  });

  it("returns no exercises for an unknown muscle", () => {
    expect(findExercisesForMuscle("unknown", exercises)).toEqual([]);
  });
});

describe("coachMuscleFor (D66)", () => {
  it("takes the first primary muscle that is on the body map", () => {
    expect(coachMuscleFor(["Chest", "triceps"], ["shoulders"])).toBe("chest");
  });

  it("skips muscles that are not on the body map, then falls back to the secondary ones", () => {
    expect(coachMuscleFor(["neck"], ["Lats"])).toBe("lats");
  });

  it("gives null when no muscle is on the body map", () => {
    expect(coachMuscleFor(["neck"], ["traps"])).toBeNull();
    expect(coachMuscleFor([], [])).toBeNull();
  });
});
