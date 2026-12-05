// Which week of a plan is a deload week (D50, #226). A fixed, pre-planned cadence
// counted from the plan's start, so it needs no model call and no logged history.
// Pure: the page passes the plan's columns and the current time.
import { dayKey } from "@/lib/progress/dates";

// Every sixth week by default (Bell et al. 2022: every 4 to 6 weeks; Rogerson et al.
// 2024: every 5.6 ± 2.3 weeks). A template plan stores its own 6 to 8 (D38).
export const DEFAULT_DELOAD_EVERY_WEEKS = 6;
// The cadences a plan, or a coach reply, may carry. A database CHECK holds the same.
export const DELOAD_EVERY_WEEKS_MIN = 4;
export const DELOAD_EVERY_WEEKS_MAX = 8;

const DAYS_PER_WEEK = 7;
const MS_PER_DAY = 86_400_000;
const FIRST_WEEK = 1;

// The Plan columns the schedule reads. Null means "not set": plans saved before D50.
export type DeloadSchedule = {
  createdAt: Date;
  deloadFrom: Date | null;
  deloadEveryWeeks: number | null;
  deloadSkippedWeek: number | null;
};

export type DeloadStatus = {
  week: number; // 1-based week of the plan
  everyWeeks: number;
  isDeload: boolean; // this week is a deload week the user has not skipped
  skipped: boolean; // this week was a deload week and the user skipped it
  weeksUntilNext: number; // 0 during a deload week
};

// Toronto calendar day of a timestamp as UTC midnight, so day arithmetic ignores
// daylight saving.
function calendarDay(date: Date): number {
  return Date.parse(`${dayKey(date)}T00:00:00Z`);
}

// Week 1 is the plan's first seven Toronto days.
export function planWeekNumber(start: Date, now: Date): number {
  const days = Math.round((calendarDay(now) - calendarDay(start)) / MS_PER_DAY);
  return Math.max(FIRST_WEEK, Math.floor(days / DAYS_PER_WEEK) + FIRST_WEEK);
}

// The stored cadence when it is a whole number from 4 to 8; otherwise the default.
export function cadenceOf(stored: number | null): number {
  return stored !== null &&
    Number.isInteger(stored) &&
    stored >= DELOAD_EVERY_WEEKS_MIN &&
    stored <= DELOAD_EVERY_WEEKS_MAX
    ? stored
    : DEFAULT_DELOAD_EVERY_WEEKS;
}

export function deloadStatus(plan: DeloadSchedule, now: Date): DeloadStatus {
  const everyWeeks = cadenceOf(plan.deloadEveryWeeks);
  const week = planWeekNumber(plan.deloadFrom ?? plan.createdAt, now);
  const scheduled = week % everyWeeks === 0;
  const skipped = scheduled && plan.deloadSkippedWeek === week;
  return {
    week,
    everyWeeks,
    isDeload: scheduled && !skipped,
    skipped,
    // A skipped deload week waits a whole cadence for the next one.
    weeksUntilNext: skipped
      ? everyWeeks
      : (everyWeeks - (week % everyWeeks)) % everyWeeks,
  };
}

// The week a "Skip this deload" press records: the current week while it is an unskipped
// deload week, otherwise null (nothing to skip).
export function skippableWeek(plan: DeloadSchedule, now: Date): number | null {
  const status = deloadStatus(plan, now);
  return status.isDeload ? status.week : null;
}
