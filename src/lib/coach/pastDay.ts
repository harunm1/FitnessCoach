// Coach memory, first part (D60, #84): the coach answers about a past workout by its date. The
// user's workout days (their own rows, D43) are held in the coach context; when a message names
// a day, code writes that day's sets as prompt lines, each lift's top set against its 8-week
// best (Epley, D36), so "was it too heavy?" is answered from numbers. Pure.
import type { WorkingWeight } from "@/lib/trainingProfile/types";
import { estimatedOneRepMax } from "@/lib/trainingProfile/workingWeights";
import { fromKg, KG_PER_LB, type WeightUnit } from "@/lib/units/convert";
import { calendarDayLabel } from "./tools/period";

export type DaySet = { reps: number; weightKg: number | null };
export type DayExercise = { name: string; sets: DaySet[] };
// One calendar day ("2026-10-24", app time zone) with every exercise logged that day.
export type WorkoutDay = { day: string; exercises: DayExercise[] };

const PERCENT = 100;
const LABEL: Record<WeightUnit, string> = { KG: "kg", LB: "lb" };
// Month keys in calendar order; a month's number is its position plus one.
const MONTH_KEYS = [
  "jan",
  "feb",
  "mar",
  "apr",
  "may",
  "jun",
  "jul",
  "aug",
  "sep",
  "oct",
  "nov",
  "dec",
];
const MONTH_KEY_LENGTH = 3;
const ISO_DATE_LENGTH = 10;
const YEAR_LENGTH = 4;

// "2026-10-24" from numbers, or null when the day does not exist (31 Feb).
function dayKeyOf(year: number, month: number, day: number): string | null {
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCMonth() === month - 1 && date.getUTCDate() === day
    ? date.toISOString().slice(0, ISO_DATE_LENGTH)
    : null;
}

function shiftDay(day: string, by: number): string {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + by);
  return date.toISOString().slice(0, ISO_DATE_LENGTH);
}

// Without a year, the latest such day not after today.
function withYear(
  month: number,
  day: number,
  year: number | undefined,
  today: string,
): string | null {
  if (year !== undefined) {
    const given = dayKeyOf(year, month, day);
    return given !== null && given <= today ? given : null;
  }
  const thisYear = Number(today.slice(0, YEAR_LENGTH));
  const candidate = dayKeyOf(thisYear, month, day);
  if (candidate === null || candidate <= today) return candidate;
  return dayKeyOf(thisYear - 1, month, day);
}

const monthOf = (word: string) =>
  MONTH_KEYS.indexOf(word.slice(0, MONTH_KEY_LENGTH).toLowerCase()) + 1;
const optionalYear = (text: string | undefined) =>
  text === undefined ? undefined : Number(text);

type Found = { index: number; day: string | null };

// ISO dates. Matches "2026-10-24"; not "2026-10" or "24-10-2026". Tester: https://regex101.com/?regex=%5Cb%28%5Cd%7B4%7D%29-%28%5Cd%7B2%7D%29-%28%5Cd%7B2%7D%29%5Cb&flags=g&testString=2026-10-24%0A2026-10
const ISO = /\b(\d{4})-(\d{2})-(\d{2})\b/g;
const DAY_MONTH =
  // Day then month name, optional ordinal and year. Matches "24 Oct", "24th October 2025"; not
  // "24 octopus" or "Oct 24". Tester: https://regex101.com/?regex=%5Cb%28%5Cd%7B1%2C2%7D%29%28%3F%3Ast%7Cnd%7Crd%7Cth%29%3F%5Cs%2B%28jan%28%3F%3Auary%29%3F%7Cfeb%28%3F%3Aruary%29%3F%7Cmar%28%3F%3Ach%29%3F%7Capr%28%3F%3Ail%29%3F%7Cmay%7Cjune%3F%7Cjuly%3F%7Caug%28%3F%3Aust%29%3F%7Csept%3F%28%3F%3Aember%29%3F%7Coct%28%3F%3Aober%29%3F%7Cnov%28%3F%3Aember%29%3F%7Cdec%28%3F%3Aember%29%3F%29%5C.%3F%28%3F%3A%5Cs%2B%28%5Cd%7B4%7D%29%29%3F%5Cb&flags=gi&testString=24%20Oct%0A24th%20October%202025%0A24%20octopus
  /\b(\d{1,2})(?:st|nd|rd|th)?\s+(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\.?(?:\s+(\d{4}))?\b/gi;
const MONTH_DAY =
  // Month name then day, optional ordinal, comma and year. Matches "October 24", "Oct 24th, 2025";
  // not "Oct" alone or "24 Oct". Tester: https://regex101.com/?regex=%5Cb%28jan%28%3F%3Auary%29%3F%7Cfeb%28%3F%3Aruary%29%3F%7Cmar%28%3F%3Ach%29%3F%7Capr%28%3F%3Ail%29%3F%7Cmay%7Cjune%3F%7Cjuly%3F%7Caug%28%3F%3Aust%29%3F%7Csept%3F%28%3F%3Aember%29%3F%7Coct%28%3F%3Aober%29%3F%7Cnov%28%3F%3Aember%29%3F%7Cdec%28%3F%3Aember%29%3F%29%5C.%3F%5Cs%2B%28%5Cd%7B1%2C2%7D%29%28%3F%3Ast%7Cnd%7Crd%7Cth%29%3F%5Cb%28%3F%3A%2C%3F%5Cs%2B%28%5Cd%7B4%7D%29%29%3F&flags=gi&testString=October%2024%0AOct%2024th%2C%202025%0A24%20Oct
  /\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\.?\s+(\d{1,2})(?:st|nd|rd|th)?\b(?:,?\s+(\d{4}))?/gi;
// Relative days. Matches "yesterday" and "today"; not "todays" or "yesterdays".
// Tester: https://regex101.com/?regex=%5Cb%28yesterday%7Ctoday%29%5Cb&flags=gi&testString=yesterday%0Atoday%0Atodays
const RELATIVE = /\b(yesterday|today)\b/gi;

function isoDays(text: string, today: string): Found[] {
  return [...text.matchAll(ISO)].map((m) => {
    const day = dayKeyOf(Number(m[1]), Number(m[2]), Number(m[3]));
    return {
      index: m.index ?? 0,
      day: day !== null && day <= today ? day : null,
    };
  });
}

function dayMonthDays(text: string, today: string): Found[] {
  return [...text.matchAll(DAY_MONTH)].map((m) => ({
    index: m.index ?? 0,
    day: withYear(monthOf(m[2] ?? ""), Number(m[1]), optionalYear(m[3]), today),
  }));
}

function monthDayDays(text: string, today: string): Found[] {
  return [...text.matchAll(MONTH_DAY)].map((m) => ({
    index: m.index ?? 0,
    day: withYear(monthOf(m[1] ?? ""), Number(m[2]), optionalYear(m[3]), today),
  }));
}

function relativeDays(text: string, today: string): Found[] {
  return [...text.matchAll(RELATIVE)].map((m) => ({
    index: m.index ?? 0,
    day: (m[1] ?? "").toLowerCase() === "today" ? today : shiftDay(today, -1),
  }));
}

// The first real past day the message names, as "2026-10-24", or null. A day that does not
// exist (31 Feb) or is after today is skipped.
export function namedDay(text: string, today: string): string | null {
  const first = [
    ...isoDays(text, today),
    ...dayMonthDays(text, today),
    ...monthDayDays(text, today),
    ...relativeDays(text, today),
  ]
    .filter((found) => found.day !== null)
    .sort((a, b) => a.index - b.index)[0];
  return first?.day ?? null;
}

const OWN_TRAINING =
  // A question about the user's training, by its words. Matches "what did I do", "my workout",
  // "too heavy", "how many sets", "I lifted", "my run"; not "did I win the lottery" or "was it
  // raining". Tester: https://regex101.com/?regex=%5Cb(what%20did%20i%20(do%7Ctrain%7Clift)%7Cworkouts%3F%7Csessions%3F%7Ctrain(ed%7Cing)%3F%7Clift(ed%7Cs%7Cing)%3F%7Csets%3F%7Creps%7Csquats%3F%7Cbench(ed)%3F%7Cdeadlifts%3F%7Cpress(ed)%3F%7Cweights%3F%7Ctoo%20heavy%7Ctoo%20light%7Cgym%7Crun%7Cran%7Cexercises%3F)%5Cb&flags=i&testString=what%20did%20I%20do%20on%2024%20Oct%0Ahow%20was%20my%20workout%0Awas%20it%20too%20heavy%0Adid%20I%20win%20the%20lottery%0Awas%20it%20raining
  /\b(what did i (do|train|lift)|workouts?|sessions?|train(ed|ing)?|lift(ed|s|ing)?|sets?|reps|squats?|bench(ed)?|deadlifts?|press(ed)?|weights?|too heavy|too light|gym|run|ran|exercises?)\b/i;

// True when the message names a past day and asks about the user's own training on it.
export function asksAboutOwnDay(
  text: string, // the user's message
  today: string | undefined,
): boolean {
  return (
    today !== undefined &&
    namedDay(text, today) !== null &&
    OWN_TRAINING.test(text)
  );
}

// How far back a day's top set is still compared with the 8-week best.
const SHARE_DAYS = 56;

const weightText = (kg: number, unit: WeightUnit) =>
  `${fromKg(kg, unit)} ${LABEL[unit]}`;
const inUnit = (kg: number, unit: WeightUnit) =>
  Math.round(unit === "LB" ? kg / KG_PER_LB : kg);

function setText(set: DaySet, unit: WeightUnit): string {
  return set.weightKg === null
    ? `${set.reps} reps (no weight)`
    : `${set.reps} x ${weightText(set.weightKg, unit)}`;
}

// The weighted set with the highest estimated 1RM, against the lift's 8-week best; none for a
// day older than those 8 weeks, where the share would compare it with later training.
function topSetLine(
  exercise: DayExercise,
  lifts: WorkingWeight[],
  unit: WeightUnit,
  withinBestWindow: boolean,
): string[] {
  if (!withinBestWindow) return [];
  const best = lifts.find((lift) => lift.exerciseName === exercise.name);
  const top = exercise.sets
    .filter(
      (set): set is { reps: number; weightKg: number } => set.weightKg !== null,
    )
    .map((set) => ({ set, e1rm: estimatedOneRepMax(set.weightKg, set.reps) }))
    .sort((a, b) => b.e1rm - a.e1rm)[0];
  if (!best || !top) return [];
  const share = Math.round((top.e1rm / best.e1rmKg) * PERCENT);
  return [
    `  Top set ${setText(top.set, unit)}, an estimated max of ${inUnit(top.e1rm, unit)} ${LABEL[unit]}: ${share}% of the 8-week best (${best.reps} x ${weightText(best.weightKg, unit)}, ${inUnit(best.e1rmKg, unit)} ${LABEL[unit]}).`,
  ];
}

// The prompt lines for a named day: its sets, a "nothing logged" line (for today, "no finished
// workout yet", since a session in progress is not read), or, for a day before the window the
// context holds, a line saying so.
export function pastDayLines(
  day: string,
  days: WorkoutDay[],
  lifts: WorkingWeight[],
  unit: WeightUnit,
  oldest: string,
  today: string,
): string[] {
  const label = calendarDayLabel(day);
  if (day < oldest) {
    return [
      `${label} is before the days the coach reads (from ${calendarDayLabel(oldest)}), so no sets are shown for it.`,
    ];
  }
  const found = days.find((d) => d.day === day);
  if (!found || found.exercises.length === 0) {
    return [
      day === today
        ? `Workout on ${label}: no finished workout logged yet today.`
        : `Workout on ${label}: nothing logged that day.`,
    ];
  }
  const withinBestWindow = day >= shiftDay(today, -SHARE_DAYS);
  return [
    `Workout on ${label} (this user's own logged sets):`,
    ...found.exercises.flatMap((exercise) => [
      `- ${exercise.name}: ${exercise.sets.map((set) => setText(set, unit)).join(", ")}.`,
      ...topSetLine(exercise, lifts, unit, withinBestWindow),
    ]),
  ];
}
