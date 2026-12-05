// Tests for carrying a deload schedule over when the coach re-plans (D50, #226): a new
// coach plan must not restart the count, or re-planning would postpone the deload.
import { describe, expect, it } from "vitest";
import { carriedDeload } from "./deloadCarry";

const SIX_WEEKS = 6;
const EIGHT_WEEKS = 8;
const FOUR_WEEKS = 4;
const WEEK_SIX = 6;
const STARTED = new Date("2026-11-02T17:00:00Z");
const CARRIED_START = new Date("2026-10-05T17:00:00Z");

describe("carriedDeload", () => {
  it("keeps the old plan's start when it had none of its own", () => {
    expect(
      carriedDeload({
        createdAt: STARTED,
        deloadFrom: null,
        deloadEveryWeeks: null,
        deloadSkippedWeek: null,
      }),
    ).toEqual({
      deloadFrom: STARTED,
      deloadEveryWeeks: SIX_WEEKS,
      deloadSkippedWeek: null,
    });
  });

  it("keeps a start the old plan already carried, its cadence and its skipped week", () => {
    expect(
      carriedDeload({
        createdAt: STARTED,
        deloadFrom: CARRIED_START,
        deloadEveryWeeks: EIGHT_WEEKS,
        deloadSkippedWeek: WEEK_SIX,
      }),
    ).toEqual({
      deloadFrom: CARRIED_START,
      deloadEveryWeeks: EIGHT_WEEKS,
      deloadSkippedWeek: WEEK_SIX,
    });
  });

  it("starts a fresh count when there is no old plan", () => {
    expect(carriedDeload(null)).toEqual({});
    expect(carriedDeload(null, FOUR_WEEKS)).toEqual({
      deloadEveryWeeks: FOUR_WEEKS,
    });
  });

  it("takes a sooner cadence from the coach but keeps the current one over a later", () => {
    const old = {
      createdAt: STARTED,
      deloadFrom: null,
      deloadEveryWeeks: null,
      deloadSkippedWeek: null,
    };
    expect(carriedDeload(old, FOUR_WEEKS).deloadEveryWeeks).toBe(FOUR_WEEKS);
    expect(carriedDeload(old, EIGHT_WEEKS).deloadEveryWeeks).toBe(SIX_WEEKS);
  });
});
