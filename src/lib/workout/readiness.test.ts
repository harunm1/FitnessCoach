import { describe, expect, it } from "vitest";
import {
  parseReadiness,
  readinessSets,
  readinessSlots,
  READINESS_RPE_MAX,
} from "./readiness";

const slots = (n: number) =>
  Array.from({ length: n }, (_, i) => ({ id: i + 1, sets: 3 }));

describe("parseReadiness", () => {
  it("accepts the three levels", () => {
    expect(parseReadiness("TIRED")).toBe("TIRED");
    expect(parseReadiness("SORE")).toBe("SORE");
    expect(parseReadiness("SHORT_ON_TIME")).toBe("SHORT_ON_TIME");
  });

  it("reads anything else as no choice", () => {
    for (const bad of ["", "FINE", "tired", null, undefined, 3, "TIRED "]) {
      expect(parseReadiness(bad)).toBeNull();
    }
  });
});

describe("readinessSets", () => {
  it("tired takes one set off an exercise with three or more, never below two", () => {
    expect(readinessSets("TIRED", 5)).toBe(4);
    expect(readinessSets("TIRED", 3)).toBe(2);
    expect(readinessSets("TIRED", 2)).toBe(2);
    expect(readinessSets("TIRED", 1)).toBe(1);
  });

  it("sore and short on time keep every set", () => {
    expect(readinessSets("SORE", 4)).toBe(4);
    expect(readinessSets("SHORT_ON_TIME", 4)).toBe(4);
  });

  it("no choice changes nothing", () => {
    expect(readinessSets(null, 4)).toBe(4);
  });
});

describe("readinessSlots", () => {
  it("short on time keeps the first half, rounded up, in plan order", () => {
    expect(readinessSlots("SHORT_ON_TIME", slots(6)).map((s) => s.id)).toEqual([
      1, 2, 3,
    ]);
    expect(readinessSlots("SHORT_ON_TIME", slots(5)).map((s) => s.id)).toEqual([
      1, 2, 3,
    ]);
    expect(readinessSlots("SHORT_ON_TIME", slots(1)).map((s) => s.id)).toEqual([
      1,
    ]);
  });

  it("the other levels keep every exercise", () => {
    expect(readinessSlots("TIRED", slots(4))).toHaveLength(4);
    expect(readinessSlots("SORE", slots(4))).toHaveLength(4);
    expect(readinessSlots(null, slots(4))).toHaveLength(4);
  });

  it("does not change the list it is given", () => {
    const input = slots(4);
    readinessSlots("SHORT_ON_TIME", input);
    expect(input).toHaveLength(4);
  });
});

it("caps the effort target at RPE 7", () => {
  expect(READINESS_RPE_MAX).toBe(7);
});
