// Coach memory, first part (D60, #84): a day named in the message is found in the user's own
// workout days and written as prompt lines, with each lift's top set against its 8-week best.
// Invented data only.
import { describe, expect, it } from "vitest";
import type { WorkingWeight } from "@/lib/trainingProfile/types";
import { toKg } from "@/lib/units/convert";
import { namedDay, pastDayLines, type WorkoutDay } from "./pastDay";

const TODAY = "2026-12-06";
const OLDEST = "2026-08-08";
const FIVE = 5;
const THREE = 3;
const EIGHT = 8;
const BEST_LB = 225;
const BEST_E1RM_LB = 262.5;
const HEAVY_LB = 245;

describe("namedDay", () => {
  it("reads '24 Oct', 'October 24', 'Oct 24th' and an ISO date", () => {
    expect(namedDay("what did I do on 24 Oct?", TODAY)).toBe("2026-10-24");
    expect(namedDay("how was October 24", TODAY)).toBe("2026-10-24");
    expect(namedDay("Oct 24th, was it too heavy?", TODAY)).toBe("2026-10-24");
    expect(namedDay("my session on 2026-10-24", TODAY)).toBe("2026-10-24");
  });

  it("takes the latest such day not after today when no year is given", () => {
    expect(namedDay("what about 20 Dec?", TODAY)).toBe("2025-12-20");
    expect(namedDay("what about 6 Dec?", TODAY)).toBe(TODAY);
  });

  it("keeps a year when one is given", () => {
    expect(namedDay("24 Oct 2025 workout", TODAY)).toBe("2025-10-24");
    expect(namedDay("Oct 24, 2025 workout", TODAY)).toBe("2025-10-24");
  });

  it("reads yesterday and today", () => {
    expect(namedDay("what did I lift yesterday", TODAY)).toBe("2026-12-05");
    expect(namedDay("how did today go", TODAY)).toBe(TODAY);
  });

  it("takes the first day named", () => {
    expect(namedDay("24 Oct or 31 Oct?", TODAY)).toBe("2026-10-24");
  });

  it("reads no day from a message without one, a day that does not exist, or a future ISO date", () => {
    expect(namedDay("how is my deadlift going?", TODAY)).toBeNull();
    expect(namedDay("what about 31 Feb?", TODAY)).toBeNull();
    expect(namedDay("plan for 2026-12-20", TODAY)).toBeNull();
    expect(namedDay("I did 5 sets of 10", TODAY)).toBeNull();
  });
});

const DEADLIFT: WorkingWeight = {
  exerciseId: "deadlift",
  exerciseName: "Barbell Deadlift",
  weightKg: toKg(BEST_LB, "LB"),
  reps: FIVE,
  e1rmKg: toKg(BEST_E1RM_LB, "LB"),
};

const DAYS: WorkoutDay[] = [
  {
    day: "2026-10-24",
    exercises: [
      {
        name: "Barbell Deadlift",
        sets: [
          { reps: FIVE, weightKg: toKg(BEST_LB, "LB") },
          { reps: THREE, weightKg: toKg(HEAVY_LB, "LB") },
        ],
      },
      { name: "Push-up", sets: [{ reps: EIGHT, weightKg: null }] },
    ],
  },
];

describe("pastDayLines", () => {
  it("lists that day's sets in the user's unit, with the top set against the 8-week best", () => {
    const lines = pastDayLines(
      "2026-10-24",
      DAYS,
      [DEADLIFT],
      "LB",
      OLDEST,
      TODAY,
    );
    const text = lines.join("\n");
    expect(lines[0]).toBe(
      "Workout on 24 Oct 2026 (this user's own logged sets):",
    );
    expect(text).toContain("Barbell Deadlift: 5 x 225 lb, 3 x 245 lb.");
    // 3 x 245 lb is stored as 111.13 kg; Epley 122.24 kg = 269.5 lb, shown 269; 103% of 262.5 lb.
    expect(text).toContain(
      "Top set 3 x 245 lb, an estimated max of 269 lb: 103% of the 8-week best (5 x 225 lb, 263 lb).",
    );
    expect(text).toContain("Push-up: 8 reps (no weight).");
  });

  it("says when nothing was logged that day", () => {
    expect(
      pastDayLines("2026-10-25", DAYS, [DEADLIFT], "LB", OLDEST, TODAY),
    ).toEqual(["Workout on 25 Oct 2026: nothing logged that day."]);
  });

  it("says when the day is before the days the coach reads", () => {
    expect(
      pastDayLines("2026-03-01", DAYS, [DEADLIFT], "LB", OLDEST, TODAY),
    ).toEqual([
      "1 Mar 2026 is before the days the coach reads (from 8 Aug 2026), so no sets are shown for it.",
    ]);
  });
});

// Verifier findings on #259: later valid dates, future years, today, and old days.
const OLD_DAY = "2026-08-20";
const OLD_DAYS: WorkoutDay[] = [
  {
    day: OLD_DAY,
    exercises: [
      {
        name: "Barbell Deadlift",
        sets: [{ reps: FIVE, weightKg: toKg(BEST_LB, "LB") }],
      },
    ],
  },
];

describe("namedDay after review (#259)", () => {
  it("skips a day that does not exist and takes the next one named", () => {
    expect(namedDay("31 Feb or 24 Oct?", TODAY)).toBe("2026-10-24");
  });

  it("reads no day from a future date with a year", () => {
    expect(namedDay("24 Oct 2027 plan", TODAY)).toBeNull();
    expect(namedDay("December 20, 2026", TODAY)).toBeNull();
  });
});

describe("pastDayLines after review (#259)", () => {
  it("says no finished workout yet for today, not 'nothing logged'", () => {
    expect(pastDayLines(TODAY, DAYS, [DEADLIFT], "LB", OLDEST, TODAY)).toEqual([
      "Workout on 6 Dec 2026: no finished workout logged yet today.",
    ]);
  });

  it("gives no share of the 8-week best for a day more than 8 weeks back", () => {
    const text = pastDayLines(
      OLD_DAY,
      OLD_DAYS,
      [DEADLIFT],
      "LB",
      OLDEST,
      TODAY,
    ).join("\n");
    expect(text).toContain("Barbell Deadlift: 5 x 225 lb.");
    expect(text).not.toContain("8-week best");
  });
});
