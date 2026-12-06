// Comparing two progress photos (D63, #195): the time between them and the change in weight,
// worked out from the dates and kilograms already stored. Pure functions, no database.
import { dayKey } from "@/lib/progress/dates";
import {
  formatBodyWeight,
  fromKgBody,
  type WeightUnit,
} from "@/lib/units/convert";

const DAYS_PER_WEEK = 7;
const HOURS_PER_DAY = 24;
const MINUTES_PER_HOUR = 60;
const SECONDS_PER_MINUTE = 60;
const MS_PER_SECOND = 1000;
// A calendar day key is read as midnight UTC, so no clock change shortens or lengthens a day.
const MS_PER_DAY =
  HOURS_PER_DAY * MINUTES_PER_HOUR * SECONDS_PER_MINUTE * MS_PER_SECOND;
const SAME_DAY = "the same day";

const plural = (count: number, word: string) =>
  `${count} ${word}${count === 1 ? "" : "s"}`;

// Whole calendar days between two instants, counted on the Toronto day each one falls on, so
// 23:50 and 00:10 the next night are one day apart.
function daysBetween(a: Date, b: Date): number {
  const dayStart = (date: Date) => Date.parse(`${dayKey(date)}T00:00:00Z`);
  return Math.round(Math.abs(dayStart(a) - dayStart(b)) / MS_PER_DAY);
}

// "the same day", "3 days", "1 week", "1 week, 2 days": whole weeks, then the days left over.
export function timeBetween(a: Date, b: Date): string {
  const days = daysBetween(a, b);
  if (days === 0) return SAME_DAY;
  const weeks = Math.floor(days / DAYS_PER_WEEK);
  const rest = days % DAYS_PER_WEEK;
  return [
    weeks > 0 ? plural(weeks, "week") : null,
    rest > 0 ? plural(rest, "day") : null,
  ]
    .filter(Boolean)
    .join(", ");
}

// "2.5 kg lighter" (or in pounds, D30), "no weight change", or null when either photo has no
// weight. Worked out from the stored kilograms, then shown in the user's unit.
export function weightChange(
  earlierKg: number | null,
  laterKg: number | null,
  unit: WeightUnit,
): string | null {
  if (earlierKg === null || laterKg === null) return null;
  const difference = laterKg - earlierKg;
  if (fromKgBody(Math.abs(difference), unit) === 0) return "no weight change";
  const size = formatBodyWeight(Math.abs(difference), unit);
  return `${size} ${difference < 0 ? "lighter" : "heavier"}`;
}

type ComparablePhoto = { takenAt: Date; weightKg: number | null };

// The two photos, earlier first whichever order they were chosen in, and one line about them:
// "6 weeks apart · 2.5 kg lighter".
export function comparePhotos<T extends ComparablePhoto>(
  a: T,
  b: T,
  unit: WeightUnit,
): { earlier: T; later: T; summary: string } {
  const [earlier, later] =
    a.takenAt.getTime() <= b.takenAt.getTime() ? [a, b] : [b, a];
  const time = timeBetween(earlier.takenAt, later.takenAt);
  const parts = [
    time === SAME_DAY ? "Taken the same day" : `${time} apart`,
    weightChange(earlier.weightKg, later.weightKg, unit),
  ];
  return { earlier, later, summary: parts.filter(Boolean).join(" · ") };
}
