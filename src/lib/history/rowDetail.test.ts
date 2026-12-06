import { describe, expect, it } from "vitest";
import { rowDetail } from "./view";

const run = { distanceKm: 5, seconds: 1500 };

describe("rowDetail", () => {
  it("gives a run its distance and pace, never a set count", () => {
    expect(rowDetail({ sets: 0, run }, "KM")).toBe("5 km · 5:00 min/km");
  });

  it("converts a run to miles for a user who chose miles", () => {
    expect(rowDetail({ sets: 0, run }, "MI")).toMatch(
      /^3\.11 mi · \d:\d\d min\/mi$/,
    );
  });

  it("shows only the distance when the run has no usable time", () => {
    expect(
      rowDetail({ sets: 0, run: { distanceKm: 5, seconds: 0 } }, "KM"),
    ).toBe("5 km");
  });

  it("shows only the distance when the run time was never recorded", () => {
    expect(
      rowDetail({ sets: 0, run: { distanceKm: 5, seconds: null } }, "KM"),
    ).toBe("5 km");
  });

  it("says No sets logged for a strength workout with none", () => {
    expect(rowDetail({ sets: 0, run: null }, "KM")).toBe("No sets logged");
  });

  it("counts sets, singular and plural", () => {
    expect(rowDetail({ sets: 1, run: null }, "KM")).toBe("1 set");
    expect(rowDetail({ sets: 12, run: null }, "KM")).toBe("12 sets");
  });
});
