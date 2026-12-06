// Tests for the plate helper in the user's unit (#95, D53): pound plates on a 45 lb bar,
// D28's kilogram set unchanged, and the weight box text read as a number.
import { describe, expect, it } from "vitest";
import { DEFAULT_BAR_KG, DEFAULT_PLATES_KG } from "./plates";
import {
  PLATE_SETUPS,
  parseBoxWeight,
  plateLoadFor,
  warmupFor,
} from "./plateLoad";

describe("PLATE_SETUPS", () => {
  it("uses a 45 lb bar and the common pound plates", () => {
    expect(PLATE_SETUPS.LB).toEqual({
      bar: 45,
      plates: [45, 35, 25, 10, 5, 2.5],
    });
  });

  it("keeps D28's kilogram bar and plates", () => {
    expect(PLATE_SETUPS.KG).toEqual({
      bar: DEFAULT_BAR_KG,
      plates: DEFAULT_PLATES_KG,
    });
  });
});

describe("plateLoadFor", () => {
  it("names pound plates for a pound weight", () => {
    expect(plateLoadFor(225, "LB")).toEqual({
      kind: "loaded",
      perSide: [45, 45],
      loadedKg: 225, // D28's field name; the number is in the unit asked for
      shortByKg: 0,
    });
    expect(plateLoadFor(185, "LB")).toMatchObject({ perSide: [45, 25] });
    expect(plateLoadFor(315, "LB")).toMatchObject({ perSide: [45, 45, 45] });
  });

  it("uses the 35 lb plate where it saves plates", () => {
    // 80 lb a side: 45 + 35 is two plates, 45 + 25 + 10 is three.
    expect(plateLoadFor(205, "LB")).toMatchObject({ perSide: [45, 35] });
  });

  it("rounds a pound weight down to what the plates make and says how far short", () => {
    expect(plateLoadFor(226, "LB")).toEqual({
      kind: "loaded",
      perSide: [45, 45],
      loadedKg: 225,
      shortByKg: 1,
    });
  });

  it("refuses a pound weight under the 45 lb bar", () => {
    expect(plateLoadFor(40, "LB")).toEqual({ kind: "below-bar", barKg: 45 });
  });

  it("keeps the kilogram answer of D28", () => {
    expect(plateLoadFor(100, "KG")).toEqual({
      kind: "loaded",
      perSide: [25, 15],
      loadedKg: 100,
      shortByKg: 0,
    });
  });

  it("refuses above 1000 in the unit shown", () => {
    expect(plateLoadFor(1001, "LB")).toEqual({
      kind: "too-heavy",
      maxKg: 1000,
    });
  });
});

describe("warmupFor", () => {
  it("ramps from the 45 lb bar in pounds", () => {
    // 40, 60 and 80% of 225 lb are 90, 135 and 180 lb, each loadable exactly.
    expect(warmupFor(225, "LB")).toEqual([
      { kg: 45, reps: 5 },
      { kg: 90, reps: 5 },
      { kg: 135, reps: 3 },
      { kg: 180, reps: 2 },
    ]);
  });

  it("ramps from the 20 kg bar in kilograms", () => {
    expect(warmupFor(100, "KG")).toEqual([
      { kg: 20, reps: 5 },
      { kg: 40, reps: 5 },
      { kg: 60, reps: 3 },
      { kg: 80, reps: 2 },
    ]);
  });

  it("has nothing to ramp to at the bar", () => {
    expect(warmupFor(45, "LB")).toEqual([]);
  });
});

describe("parseBoxWeight", () => {
  it("reads a typed weight", () => {
    expect(parseBoxWeight("225")).toBe(225);
    expect(parseBoxWeight(" 102.5 ")).toBe(102.5);
    expect(parseBoxWeight("102,5")).toBe(102.5); // the forms accept a comma too
  });

  it("returns null for an empty or non-numeric box", () => {
    expect(parseBoxWeight("")).toBeNull();
    expect(parseBoxWeight("   ")).toBeNull();
    expect(parseBoxWeight("abc")).toBeNull();
    expect(parseBoxWeight("12kg")).toBeNull();
    expect(parseBoxWeight("1e3")).toBeNull();
  });
});
