// Time between two progress photos and the weight change, worked out from stored dates and
// kilograms (D63, #195). Dates are ISO strings so no number sits in the tests.
import { describe, expect, it } from "vitest";
import { comparePhotos, timeBetween, weightChange } from "./between";

const at = (iso: string) => new Date(iso);
type Photo = { takenAt: Date; weightKg: number | null };

const HEAVIER_KG = 82;
const LIGHTER_KG = 79.5;
const STEADY_KG = 80;
const FIRST_PHOTO_KG = 84;
const SECOND_PHOTO_KG = 81.5;

describe("timeBetween", () => {
  it("says the same day for two photos on one Toronto day", () => {
    expect(
      timeBetween(at("2026-11-12T14:00:00Z"), at("2026-11-12T22:00:00Z")),
    ).toBe("the same day");
  });

  it("counts the day the clocks go forward as a whole day, not 23 hours", () => {
    // 15:00 EST on 7 March and 16:00 EDT on 8 March are 23 hours apart: still one day.
    expect(
      timeBetween(at("2026-03-07T20:00:00Z"), at("2026-03-08T20:00:00Z")),
    ).toBe("1 day");
  });

  it("counts calendar days in Toronto, not 24-hour spans", () => {
    // 23:50 and 00:10 the next day in Toronto (EST), 20 minutes apart.
    expect(
      timeBetween(at("2026-11-13T04:50:00Z"), at("2026-11-13T05:10:00Z")),
    ).toBe("1 day");
  });

  it("gives days under a week, singular and plural", () => {
    expect(
      timeBetween(at("2026-11-12T15:00:00Z"), at("2026-11-15T15:00:00Z")),
    ).toBe("3 days");
  });

  it("gives whole weeks, then the days left over", () => {
    expect(
      timeBetween(at("2026-11-01T15:00:00Z"), at("2026-11-08T15:00:00Z")),
    ).toBe("1 week");
    expect(
      timeBetween(at("2026-11-01T15:00:00Z"), at("2026-11-10T15:00:00Z")),
    ).toBe("1 week, 2 days");
    expect(
      timeBetween(at("2026-11-01T15:00:00Z"), at("2026-11-22T15:00:00Z")),
    ).toBe("3 weeks");
  });

  it("reads the same whichever photo is given first", () => {
    expect(
      timeBetween(at("2026-11-10T15:00:00Z"), at("2026-11-01T15:00:00Z")),
    ).toBe("1 week, 2 days");
  });
});

describe("weightChange", () => {
  it("is null unless both photos have a weight", () => {
    expect(weightChange(null, STEADY_KG, "KG")).toBeNull();
    expect(weightChange(STEADY_KG, null, "KG")).toBeNull();
  });

  it("says lighter or heavier, in the user's unit", () => {
    expect(weightChange(HEAVIER_KG, LIGHTER_KG, "KG")).toBe("2.5 kg lighter");
    expect(weightChange(LIGHTER_KG, HEAVIER_KG, "KG")).toBe("2.5 kg heavier");
    // 2.5 kg is 5.5 lb to a tenth.
    expect(weightChange(HEAVIER_KG, LIGHTER_KG, "LB")).toBe("5.5 lb lighter");
  });

  // The difference is worked out in kilograms and converted once. Converting each weight to
  // pounds first (176.4 and 176.3) would read as 0.1 lb lighter.
  it("rounds the difference once, not each weight", () => {
    expect(weightChange(80.01, 79.99, "LB")).toBe("no weight change");
  });

  it("says no change when the difference shows as zero", () => {
    expect(weightChange(STEADY_KG, STEADY_KG, "KG")).toBe("no weight change");
  });
});

describe("comparePhotos", () => {
  const first: Photo = {
    takenAt: at("2026-10-01T15:00:00Z"),
    weightKg: FIRST_PHOTO_KG,
  };
  const second: Photo = {
    takenAt: at("2026-11-12T15:00:00Z"),
    weightKg: SECOND_PHOTO_KG,
  };

  it("orders the two by date, so picking them the wrong way round still reads right", () => {
    const forward = comparePhotos(first, second, "KG");
    const backward = comparePhotos(second, first, "KG");
    expect(forward.earlier).toBe(first);
    expect(backward.earlier).toBe(first);
    expect(backward.later).toBe(second);
    expect(backward.summary).toBe(forward.summary);
  });

  it("joins the time and the weight change in one line", () => {
    expect(comparePhotos(first, second, "KG").summary).toBe(
      "6 weeks apart · 2.5 kg lighter",
    );
  });

  it("leaves the weight out when a photo has none", () => {
    expect(
      comparePhotos(first, { ...second, weightKg: null }, "KG").summary,
    ).toBe("6 weeks apart");
  });

  it("words a same-day pair without 'apart'", () => {
    expect(comparePhotos(first, first, "KG").summary).toBe(
      "Taken the same day · no weight change",
    );
  });
});
