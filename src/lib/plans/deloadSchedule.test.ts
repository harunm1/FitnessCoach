// Tests for the deload schedule (D50, #226): which week of a plan is a deload week.
import { describe, expect, it } from "vitest";
import {
  DEFAULT_DELOAD_EVERY_WEEKS,
  deloadStatus,
  planWeekNumber,
  skippableWeek,
  type DeloadSchedule,
} from "./deloadSchedule";

// Week numbers and cadences the cases below use.
const WEEK_ONE = 1;
const WEEK_TWO = 2;
const WEEK_SIX = 6;
const WEEK_EIGHT = 8;
const WEEK_TWELVE = 12;
const SIX_WEEKS = 6;
const EIGHT_WEEKS = 8;
const OUT_OF_RANGE = 0;
const NONE_LEFT = 0;
const FIVE_LEFT = 5;

// Noon in Toronto, so the day never depends on the hour.
const day = (iso: string) => new Date(`${iso}T17:00:00Z`);

// A plan started on Monday 2 Nov 2026; its week 6 runs 7 to 13 Dec.
const schedule = (over: Partial<DeloadSchedule> = {}): DeloadSchedule => ({
  createdAt: day("2026-11-02"),
  deloadFrom: null,
  deloadEveryWeeks: null,
  deloadSkippedWeek: null,
  ...over,
});

describe("planWeekNumber", () => {
  it("counts the plan's first seven days as week 1", () => {
    expect(planWeekNumber(day("2026-11-02"), day("2026-11-02"))).toBe(WEEK_ONE);
    expect(planWeekNumber(day("2026-11-02"), day("2026-11-08"))).toBe(WEEK_ONE);
    expect(planWeekNumber(day("2026-11-02"), day("2026-11-09"))).toBe(WEEK_TWO);
  });

  it("counts Toronto calendar days, so a clock change does not shift the week", () => {
    // Daylight saving ended on 1 Nov 2026; 25 Oct to 1 Nov is one week, not 6.96 days.
    expect(planWeekNumber(day("2026-10-25"), day("2026-11-01"))).toBe(WEEK_TWO);
  });

  it("reads a late-evening start in Toronto as that Toronto day", () => {
    // 23:30 Toronto on 2 Nov is already 3 Nov in UTC.
    const lateStart = new Date("2026-11-03T04:30:00Z");
    expect(planWeekNumber(lateStart, day("2026-11-09"))).toBe(WEEK_TWO);
  });

  it("never returns a week before 1 when the clock is behind the start", () => {
    expect(planWeekNumber(day("2026-11-10"), day("2026-11-02"))).toBe(WEEK_ONE);
  });
});

describe("deloadStatus", () => {
  it("uses a 6-week cadence when the plan stores none (plans saved before D50)", () => {
    expect(DEFAULT_DELOAD_EVERY_WEEKS).toBe(SIX_WEEKS);
    expect(deloadStatus(schedule(), day("2026-12-07"))).toMatchObject({
      week: WEEK_SIX,
      everyWeeks: SIX_WEEKS,
      isDeload: true,
      skipped: false,
    });
  });

  it("is a normal week before and after the deload week", () => {
    expect(deloadStatus(schedule(), day("2026-12-06")).isDeload).toBe(false);
    expect(deloadStatus(schedule(), day("2026-12-14")).isDeload).toBe(false);
  });

  it("repeats on the cadence", () => {
    expect(deloadStatus(schedule(), day("2027-01-18"))).toMatchObject({
      week: WEEK_TWELVE,
      isDeload: true,
    });
  });

  it("follows the plan's own cadence, such as a template's 8 weeks", () => {
    const eight = schedule({ deloadEveryWeeks: EIGHT_WEEKS });
    expect(deloadStatus(eight, day("2026-12-07")).isDeload).toBe(false);
    expect(deloadStatus(eight, day("2026-12-21"))).toMatchObject({
      week: WEEK_EIGHT,
      isDeload: true,
    });
  });

  it("counts from deloadFrom when a coach re-plan carried the start over", () => {
    const carried = schedule({
      createdAt: day("2026-12-01"),
      deloadFrom: day("2026-11-02"),
    });
    expect(deloadStatus(carried, day("2026-12-07"))).toMatchObject({
      week: WEEK_SIX,
      isDeload: true,
    });
  });

  it("turns a skipped deload week back into a normal week", () => {
    const skipped = schedule({ deloadSkippedWeek: WEEK_SIX });
    expect(deloadStatus(skipped, day("2026-12-07"))).toMatchObject({
      week: WEEK_SIX,
      isDeload: false,
      skipped: true,
    });
  });

  it("still schedules the next deload after a skipped one", () => {
    const skipped = schedule({ deloadSkippedWeek: WEEK_SIX });
    expect(deloadStatus(skipped, day("2027-01-18"))).toMatchObject({
      week: WEEK_TWELVE,
      isDeload: true,
      skipped: false,
    });
  });

  it("says how many weeks are left until the next deload", () => {
    const left = (iso: string) =>
      deloadStatus(schedule(), day(iso)).weeksUntilNext;
    expect(left("2026-11-02")).toBe(FIVE_LEFT);
    expect(left("2026-12-07")).toBe(NONE_LEFT);
    expect(left("2026-12-14")).toBe(FIVE_LEFT);
  });

  it("ignores a stored cadence outside 4 to 8 and uses the default", () => {
    // The database CHECK holds this too; the rule does not trust a bad row.
    const bad = schedule({ deloadEveryWeeks: OUT_OF_RANGE });
    expect(deloadStatus(bad, day("2026-12-07"))).toMatchObject({
      everyWeeks: SIX_WEEKS,
      isDeload: true,
    });
  });
});

describe("skippableWeek", () => {
  it("names the deload week the user is in, so the skip records that week", () => {
    expect(skippableWeek(schedule(), day("2026-12-07"))).toBe(WEEK_SIX);
  });

  it("gives nothing outside a deload week or once it is skipped", () => {
    expect(skippableWeek(schedule(), day("2026-12-14"))).toBeNull();
    expect(
      skippableWeek(
        schedule({ deloadSkippedWeek: WEEK_SIX }),
        day("2026-12-07"),
      ),
    ).toBeNull();
  });
});
