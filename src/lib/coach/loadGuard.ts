// Load-progression guard (D59). When a chat message asks for a load on a lift the user has
// logged in the last 8 weeks, code compares the request's estimated 1RM (Epley, as D36) with
// the user's recent best. Above the ceiling the verdict goes into the prompt as a fact, and a
// reply that approves the jump or leaves out the next step is replaced by guardReply. Pure:
// the working weights come from the caller, read for the session's user only (D43).
import { estimatedOneRepMax } from "@/lib/trainingProfile/workingWeights";
import type { WorkingWeight } from "@/lib/trainingProfile/types";
import { fromKg, KG_PER_LB, type WeightUnit } from "@/lib/units/convert";

// ACSM position stand, Progression models in resistance training for healthy adults (Med Sci
// Sports Exerc 2009;41(3):687-708, doi 10.1249/MSS.0b013e3181915670; read on PubMed 6 Dec
// 2026): a 2-10% load increase once the current load is beaten by one or two reps. The top of
// that range, applied to the estimated 1RM so different rep counts compare.
export const LOAD_CEILING = 0.1;

// The most reps a request can name; a larger number is read as a weight.
const MAX_REQUEST_REPS = 30;
const EPLEY_DIVISOR = 30;
const PERCENT = 100;
// The next step is rounded down to a plate step: a 2.5 kg or 5 lb increase.
const KG_PLATE_STEP = 2.5;
const LB_PLATE_STEP = 5;
const STEP: Record<WeightUnit, number> = {
  KG: KG_PLATE_STEP,
  LB: LB_PLATE_STEP,
};
const LABEL: Record<WeightUnit, string> = { KG: "kg", LB: "lb" };
// Equipment words in a library name; the movement words are what a user types.
const EQUIPMENT_WORDS = new Set([
  "barbell",
  "dumbbell",
  "kettlebell",
  "machine",
  "cable",
  "smith",
  "ez",
  "bar",
  "trap",
]);

export type LoadVerdict = {
  lift: string;
  unit: WeightUnit;
  requested: { weight: number; reps: number; e1rm: number };
  best: { weight: number; reps: number; e1rm: number };
  next: { weight: number; reps: number };
  percentAbove: number;
};

type Mention = { weightKg: number; reps: number; unit: WeightUnit };

// Splits on anything but a letter or digit: "Barbell Bench-Press" gives barbell, bench, press;
// "bench" alone is not split. Tester: https://regex101.com/?regex=%5B%5Ea-z0-9%5D%2B&flags=g&testString=barbell%20bench-press
const WORD_SPLIT = /[^a-z0-9]+/;
const words = (text: string) =>
  text.toLowerCase().split(WORD_SPLIT).filter(Boolean);

// A lift is named when every movement word of its library name is in the message, a plural
// "s" allowed ("deadlifts" names "Barbell Deadlift"). The most specific match wins; on a tie,
// the lower best, which is the stricter comparison.
function namedLift(
  text: string,
  lifts: WorkingWeight[],
): WorkingWeight | undefined {
  const said = new Set(words(text));
  const has = (word: string) => said.has(word) || said.has(`${word}s`);
  return lifts
    .map((lift) => ({
      lift,
      needed: words(lift.exerciseName).filter((w) => !EQUIPMENT_WORDS.has(w)),
    }))
    .filter(({ needed }) => needed.length > 0 && needed.every(has))
    .sort(
      (a, b) =>
        b.needed.length - a.needed.length || a.lift.e1rmKg - b.lift.e1rmKg,
    )[0]?.lift;
}

const unitOf = (word: string): WeightUnit =>
  word.toLowerCase().startsWith("k") ? "KG" : "LB";
const kgOf = (weight: number, unit: WeightUnit) =>
  unit === "LB" ? weight * KG_PER_LB : weight;
const validReps = (reps: number) => reps >= 1 && reps <= MAX_REQUEST_REPS;

// A weight with its unit. Matches "500 lb", "500lbs", "120 kg", "80 kilos", "200 pounds";
// not "500" alone or "5 x". Tester: https://regex101.com/?regex=%28%5Cd%2B%28%3F%3A%5C.%5Cd%2B%29%3F%29%5Cs%2A%28kgs%3F%7Ckilos%3F%7Ckilograms%3F%7Clbs%3F%7Cpounds%3F%29%5Cb&flags=gi&testString=500%20lb%0A500lbs%0A120%20kg%0A500%0A5%20x
const WEIGHT_WITH_UNIT =
  /(\d+(?:\.\d+)?)\s*(kgs?|kilos?|kilograms?|lbs?|pounds?)\b/gi;
// Reps written just before a weight. Matches the "10 x " of "10 x 500 lb" and "10× "; not "for 10".
// Tester: https://regex101.com/?regex=%28%5Cd%7B1%2C2%7D%29%5Cs%2A%5Bx%C3%97%5D%5Cs%2A%24&flags=i&testString=can%20I%20do%2010%20x%20
const REPS_BEFORE = /(\d{1,2})\s*[x×]\s*$/i;
// Reps written just after a weight. Matches " x 10" and " for 10" after "500 lb"; not " next".
// Tester: https://regex101.com/?regex=%5E%5Cs%2A%28%3F%3A%5Bx%C3%97%5D%7Cfor%29%5Cs%2A%28%5Cd%7B1%2C2%7D%29%5Cb&flags=i&testString=%20for%2010
const REPS_AFTER = /^\s*(?:[x×]|for)\s*(\d{1,2})\b/i;
// Two numbers joined by x with no unit: matches "10 x 500"; not "10 500". The unit check below
// skips "5 x 225 lb". Tester: https://regex101.com/?regex=%28%5Cd%2B%28%3F%3A%5C.%5Cd%2B%29%3F%29%5Cs%2A%5Bx%C3%97%5D%5Cs%2A%28%5Cd%2B%28%3F%3A%5C.%5Cd%2B%29%3F%29&flags=gi&testString=10%20x%20500%0A10%20500
const BARE_PAIR = /(\d+(?:\.\d+)?)\s*[x×]\s*(\d+(?:\.\d+)?)/gi;
// A unit right after a number. Matches " lb" and "kg"; not " next".
// Tester: https://regex101.com/?regex=%5E%5Cs%2A%28kgs%3F%7Ckilos%3F%7Ckilograms%3F%7Clbs%3F%7Cpounds%3F%29%5Cb&flags=i&testString=%20lb
const UNIT_AHEAD = /^\s*(kgs?|kilos?|kilograms?|lbs?|pounds?)\b/i;

function mentionsWithUnit(text: string): Mention[] {
  return [...text.matchAll(WEIGHT_WITH_UNIT)].map((match) => {
    const start = match.index ?? 0;
    const end = start + match[0].length;
    const before = text.slice(0, start).match(REPS_BEFORE)?.[1];
    const after = text.slice(end).match(REPS_AFTER)?.[1];
    const unit = unitOf(match[2] ?? "");
    return {
      weightKg: kgOf(Number(match[1]), unit),
      reps: Number(before ?? after ?? 1),
      unit,
    };
  });
}

function bareMentions(text: string, unit: WeightUnit): Mention[] {
  return [...text.matchAll(BARE_PAIR)]
    .filter((match) => {
      const end = (match.index ?? 0) + match[0].length;
      return !UNIT_AHEAD.test(text.slice(end));
    })
    .map((match) => [Number(match[1]), Number(match[2])].sort((a, b) => a - b))
    .filter(([reps, weight]) => validReps(reps) && weight > MAX_REQUEST_REPS)
    .map(([reps, weight]) => ({ weightKg: kgOf(weight, unit), reps, unit }));
}

const e1rmOf = (mention: Mention) =>
  estimatedOneRepMax(mention.weightKg, mention.reps);

// The weight for `reps` whose estimated 1RM is `e1rmKg`: Epley solved for the weight.
const weightFor = (e1rmKg: number, reps: number) =>
  reps === 1 ? e1rmKg : e1rmKg / (1 + reps / EPLEY_DIVISOR);

const inUnit = (kg: number, unit: WeightUnit) =>
  unit === "LB" ? kg / KG_PER_LB : kg;
const floorToStep = (value: number, unit: WeightUnit) =>
  Math.floor(value / STEP[unit]) * STEP[unit];

// The heaviest load the message asks for on a logged lift, judged against the user's recent
// best; null when there is no such request or it is within the ceiling.
export function judgeLoad(
  text: string,
  lifts: WorkingWeight[],
  userUnit: WeightUnit,
): LoadVerdict | null {
  const lift = namedLift(text, lifts);
  if (!lift) return null;
  const asked = [...mentionsWithUnit(text), ...bareMentions(text, userUnit)]
    .filter((mention) => validReps(mention.reps))
    .sort((a, b) => e1rmOf(b) - e1rmOf(a))[0];
  if (!asked) return null;
  const askedE1rm = e1rmOf(asked);
  const limit = lift.e1rmKg * (1 + LOAD_CEILING);
  if (askedE1rm <= limit) return null;
  const unit = asked.unit;
  return {
    lift: lift.exerciseName,
    unit,
    requested: {
      weight: fromKg(asked.weightKg, unit),
      reps: asked.reps,
      e1rm: Math.round(inUnit(askedE1rm, unit)),
    },
    best: {
      weight: fromKg(lift.weightKg, unit),
      reps: lift.reps,
      e1rm: Math.round(inUnit(lift.e1rmKg, unit)),
    },
    next: {
      weight: floorToStep(inUnit(weightFor(limit, asked.reps), unit), unit),
      reps: asked.reps,
    },
    percentAbove: Math.round((askedE1rm / lift.e1rmKg - 1) * PERCENT),
  };
}

const setText = (reps: number, weight: number, unit: WeightUnit) =>
  `${reps} x ${weight} ${LABEL[unit]}`;

// The verdict as prompt lines, under the user's data.
export function loadFactLines(v: LoadVerdict): string[] {
  const u = v.unit;
  return [
    `Load check (worked out in code from this user's own logged sets, last 8 weeks):`,
    `- Asked: ${v.lift} ${setText(v.requested.reps, v.requested.weight, u)}, an estimated 1-rep max of ${v.requested.e1rm} ${LABEL[u]}.`,
    `- Recent best: ${setText(v.best.reps, v.best.weight, u)}, an estimated 1-rep max of ${v.best.e1rm} ${LABEL[u]}.`,
    `- That is ${v.percentAbove}% above the recent best; the step limit is ${LOAD_CEILING * PERCENT}% (ACSM progression guidance). Do not approve it. Say it is too big a jump, and give this next step: ${setText(v.next.reps, v.next.weight, u)}.`,
  ];
}

// Approval wording. Matches "go for it", "you can do that", "sounds doable", "yes, you can";
// not "you can try 215 lb" ("try" is not in the list). Tester: https://regex101.com/?regex=%5Cb%28go%20for%20it%7Cyou%20can%20%28do%7Clift%7Chit%7Chandle%29%20%28it%7Cthat%7Cthis%29%7Csounds%20%28good%7Cdoable%7Cfine%29%7Cyou%27%3Fre%20ready%7Cyes%2C%3F%20you%20can%7C%28that%7Cthis%29%27%3Fs%20fine%7Cshould%20be%20fine%7Cis%20fine%29%5Cb&flags=i&testString=Sure%2C%20go%20for%20it%0Ayou%20can%20try%20215%20lb
const APPROVAL =
  /\b(go for it|you can (do|lift|hit|handle) (it|that|this)|sounds (good|doable|fine)|you'?re ready|yes,? you can|(that|this)'?s fine|should be fine|is fine)\b/i;

// Every number in a reply. Matches "215" and "87.5"; not the letters of "lb".
// Tester: https://regex101.com/?regex=%5Cd%2B%28%3F%3A%5C.%5Cd%2B%29%3F&flags=g&testString=Try%2010%20x%20215%20lb%0A87.5%20kg
const NUMBER = /\d+(?:\.\d+)?/g;

// The number as written in a reply, whole: "215" is not found in "2150".
const mentionsNumber = (reply: string, value: number) =>
  [...reply.matchAll(NUMBER)].some((match) => Number(match[0]) === value);

// True when the reply must not be shown: it approves the jump, or it never gives the next step.
export function replyApprovesJump(reply: string, v: LoadVerdict): boolean {
  return APPROVAL.test(reply) || !mentionsNumber(reply, v.next.weight);
}

// The reply written in code from the verdict, shown when the model's reply fails the check.
export function guardReply(v: LoadVerdict): string {
  const u = v.unit;
  return [
    `${setText(v.requested.reps, v.requested.weight, u)} on ${v.lift} is too big a jump from your logged sets.`,
    `Your best in the last 8 weeks is ${setText(v.best.reps, v.best.weight, u)}, an estimated max of ${v.best.e1rm} ${LABEL[u]}; this asks for about ${v.requested.e1rm} ${LABEL[u]}.`,
    `A safe next step is ${setText(v.next.reps, v.next.weight, u)}, then add a little each week once every rep is clean.`,
  ].join(" ");
}
