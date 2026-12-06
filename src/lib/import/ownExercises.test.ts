// A Hevy title that matches no library exercise becomes the importer's own exercise (D65, #281).
import { describe, expect, it, vi } from "vitest";
import {
  keepAsOwn,
  ownExerciseId,
  ownExerciseRows,
  titlesToKeep,
} from "./ownExercises";

// "own_" + user id + "_" + 16 lowercase hex characters.
// Matches "own_user-a_0123456789abcdef"; rejects "own_user-a_XYZ".
// Tester: https://regex101.com/?regex=%5Eown_user-a_%5B0-9a-f%5D%7B16%7D%24&testString=own_user-a_0123456789abcdef
const OWN_ID_SHAPE = /^own_user-a_[0-9a-f]{16}$/;

describe("ownExerciseId", () => {
  it("is the same for the same user and title, so a second upload reuses the row", () => {
    expect(ownExerciseId("user-a", "Cable Y Raise")).toBe(
      ownExerciseId("user-a", "Cable Y Raise"),
    );
  });

  it("names the owner and a short hash of the title", () => {
    expect(ownExerciseId("user-a", "Cable Y Raise")).toMatch(OWN_ID_SHAPE);
  });

  it("differs between titles that would slug alike, and between users", () => {
    const ids = [
      ownExerciseId("user-a", "Face-Pull"),
      ownExerciseId("user-a", "Face Pull"),
      ownExerciseId("user-b", "Face-Pull"),
    ];
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe("ownExerciseRows", () => {
  it("makes one owned row per distinct title, with no muscles, cues or images", () => {
    const rows = ownExerciseRows("user-a", ["Cable Y Raise", "Cable Y Raise"]);
    expect(rows).toEqual([
      {
        id: ownExerciseId("user-a", "Cable Y Raise"),
        name: "Cable Y Raise",
        ownerId: "user-a",
        level: "BEGINNER",
        category: "strength",
        equipment: null,
        primaryMuscles: [],
        secondaryMuscles: [],
        instructions: [],
        images: [],
        cues: [],
        commonMistakes: [],
      },
    ]);
  });
});

describe("titlesToKeep", () => {
  it("keeps every unmatched title the user did not map to a library exercise", () => {
    expect(
      titlesToKeep(["Zercher Carry", "Sled Push", "Odd Lift"], {
        "Sled Push": "sled",
      }),
    ).toEqual(["Zercher Carry", "Odd Lift"]);
  });

  it("treats a title like __proto__ as an ordinary name", () => {
    expect(titlesToKeep(["__proto__", "constructor"], {})).toEqual([
      "__proto__",
      "constructor",
    ]);
  });
});

describe("keepAsOwn", () => {
  function fakeDb() {
    const createMany = vi.fn(async () => ({ count: 1 }));
    return { db: { exercise: { createMany } }, createMany };
  }

  it("saves the rows once, skipping ones a first upload made, and maps each title to its row", async () => {
    const { db, createMany } = fakeDb();
    const mapping = await keepAsOwn(db, "user-a", ["Cable Y Raise"]);
    expect(createMany).toHaveBeenCalledWith({
      data: ownExerciseRows("user-a", ["Cable Y Raise"]),
      skipDuplicates: true,
    });
    expect(mapping).toEqual({
      "Cable Y Raise": ownExerciseId("user-a", "Cable Y Raise"),
    });
  });

  it("writes nothing when every title is matched or mapped", async () => {
    const { db, createMany } = fakeDb();
    expect(await keepAsOwn(db, "user-a", [])).toEqual({});
    expect(createMany).not.toHaveBeenCalled();
  });
});
