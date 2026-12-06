// Load-progression guard (D59). When a chat message asks for a load on a lift the user has
// logged in the last 8 weeks, code compares the request's estimated 1RM (Epley, as D36) with
// the user's recent best. Above the ceiling the verdict goes into the prompt as a fact, and a
// reply that approves the jump or leaves out the next step is replaced by guardReply. Pure:
// the working weights come from the caller, read for the session's user only (D43).
import { estimatedOneRepMax } from "@/lib/trainingProfile/workingWeights";
import type { WorkingWeight } from "@/lib/trainingProfile/types";
import { fromKg, KG_PER_LB, type WeightUnit } from "@/lib/units/convert";
import { namedLifts, pairWeights } from "./loadGuardLifts";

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
// Reps written as a word, "ten reps".
const NUMBER_WORDS = [
  "one",
  "two",
  "three",
  "four",
  "five",
  "six",
  "seven",
  "eight",
  "nine",
  "ten",
  "eleven",
  "twelve",
  "thirteen",
  "fourteen",
  "fifteen", // more reps than this are rarely written as a word
];
// How far before or after a weight its reps are looked for, in characters: about a short clause.
const REPS_WINDOW = 30;

export type LoadVerdict = {
  lift: string;
  unit: WeightUnit;
  requested: { weight: number; reps: number; e1rm: number };
  best: { weight: number; reps: number; e1rm: number };
  next: { weight: number; reps: number };
  percentAbove: number;
};

// at: where the weight starts in the message, to pair it with the lift named nearest it.
// repsNear: whether its reps were written next to it; if not, the message's reps are read.
type Mention = {
  weightKg: number;
  reps: number;
  unit: WeightUnit;
  at: number;
  end: number;
  repsNear: boolean;
};

const unitOf = (word: string): WeightUnit =>
  word.toLowerCase().startsWith("k") ? "KG" : "LB";
const kgOf = (weight: number, unit: WeightUnit) =>
  unit === "LB" ? weight * KG_PER_LB : weight;
const validReps = (reps: number) => reps >= 1 && reps <= MAX_REQUEST_REPS;

// A thousands comma. Matches "1,000" and "12,500"; not "102,5". Tester: https://regex101.com/?regex=%5E%5Cd%7B1%2C3%7D%28%3F%3A%2C%5Cd%7B3%7D%29%2B%24&flags=&testString=1%2C000%0A102%2C5
const THOUSANDS = /^\d{1,3}(?:,\d{3})+$/;
// "1,000" is a thousand; "102,5" is a decimal comma.
const numberOf = (text: string) =>
  Number(
    THOUSANDS.test(text) ? text.replaceAll(",", "") : text.replace(",", "."),
  );
const repsOf = (text: string) => {
  const index = NUMBER_WORDS.indexOf(text.toLowerCase());
  return index >= 0 ? index + 1 : Number(text);
};

const WEIGHT_WITH_UNIT =
  // A weight with its unit, up to four digits, a decimal point or comma, or thousands commas.
  // Matches "500 lb", "500lbs", "500lbx10", "102,5 kg", "1,000 lb"; not "500" alone or "5 x".
  // Tester: https://regex101.com/?regex=%28%3F%3C%21%5Cd%5B.%2C%5D%29%28%3F%3C%21%5Cd%29%28%5Cd%7B1%2C3%7D%28%3F%3A%2C%5Cd%7B3%7D%29%2B%7C%5Cd%7B1%2C4%7D%28%3F%3A%5B.%2C%5D%5Cd%7B1%2C2%7D%29%3F%29%5Cs%2A%28kgs%3F%7Ckilos%3F%7Ckilograms%3F%7Clbs%3F%7Cpounds%3F%29%28%3F%21%5Ba-wyz%5D%29&flags=gi&testString=500%20lb%0A500lbx10%0A102%2C5%20kg%0A1%2C000%20lb%0A500
  /(?<!\d[.,])(?<!\d)(\d{1,3}(?:,\d{3})+|\d{1,4}(?:[.,]\d{1,2})?)\s*(kgs?|kilos?|kilograms?|lbs?|pounds?)(?![a-wyz])/gi;
const REPS_BEFORE =
  // Reps written before a weight. Matches the "10 x " of "10 x 500 lb", "10 reps at ", "8 reps of ",
  // "8 of ", "ten reps at " and the "8 using " of "5 sets of 8 using"; not "for 10 ". Tester: https://regex101.com/?regex=(%5Cd%7B1%2C2%7D%7Cone%7Ctwo%7Cthree%7Cfour%7Cfive%7Csix%7Cseven%7Ceight%7Cnine%7Cten%7Celeven%7Ctwelve%7Cthirteen%7Cfourteen%7Cfifteen)%5Cs*(%3F%3Areps%3F%5Cs*)%3F(%3F%3A%5Bx%C3%97%5D%7Cat%7C%40%7Cwith%7Cof%7Cusing)%5Cs*%24&flags=i&testString=deadlift%2010%20reps%20at%20%0A8%20reps%20of%20%0A5%20sets%20of%208%20using%20%0Afor%2010%20
  /(\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen)\s*(?:reps?\s*)?(?:[x×]|at|@|with|of|using)\s*$/i;
const SETS_BY_REPS =
  // Sets by reps right before a weight. Matches the "3x8 " of "squat 3x8 405 lb", reading 8 as
  // the reps; not "10 x " alone. Tester: https://regex101.com/?regex=%5Cd%7B1%2C2%7D%5Cs*%5Bx%C3%97%5D%5Cs*(%5Cd%7B1%2C2%7D)%5Cs*%24&flags=i&testString=squat%203x8%20%0A10%20x%20500
  /\d{1,2}\s*[x×]\s*(\d{1,2})\s*$/i;
const REPS_AFTER =
  // Reps written after a weight. Matches " x 10", " for 10", " for ten", " for sets of 8", ", 10 reps"
  // and " 10 times"; not " 2 weeks from now". Tester: https://regex101.com/?regex=%5E%5Cs*(%3F%3A(%3F%3A%5Bx%C3%97%5D%7Cfor)%5Cs*(%3F%3Asets%3F%5Cs%2Bof%5Cs*)%3F(%5Cd%7B1%2C2%7D%7Cone%7Ctwo%7Cthree%7Cfour%7Cfive%7Csix%7Cseven%7Ceight%7Cnine%7Cten%7Celeven%7Ctwelve%7Cthirteen%7Cfourteen%7Cfifteen)%5Cb%7C%2C%3F%5Cs*(%5Cd%7B1%2C2%7D%7Cone%7Ctwo%7Cthree%7Cfour%7Cfive%7Csix%7Cseven%7Ceight%7Cnine%7Cten%7Celeven%7Ctwelve%7Cthirteen%7Cfourteen%7Cfifteen)%5Cs*(%3F%3Areps%3F%7Ctimes)%5Cb)&flags=i&testString=%20for%20sets%20of%208%0A%20for%20ten%0A%2C%2010%20reps%0A%202%20weeks%20from%20now
  /^\s*(?:(?:[x×]|for)\s*(?:sets?\s+of\s*)?(\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen)\b|,?\s*(\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen)\s*(?:reps?|times)\b|,?\s*\d{1,2}\s*sets?\s+of\s*(\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen)\b)/i;
const BARE_NUMBER =
  // A three-digit number with no unit at the end of a question or before a time word. Matches the
  // "500" of "deadlift 500?", "500 next week", "500 by 2027"; not "500 lb", "300 reps", "day 400", "2027" or "1.500".
  // Tester: https://regex101.com/?regex=(%3F%3C!%5B%5Cd.%2C%3A%2F-%5D)(%5Cd%7B3%7D)(%3F!%5B%5Cd.%2C%3A%2F-%5D)(%3F%3D%5Cs*%24%7C%5Cs*%5B%3F!%3B%5D%7C%5Cs*%5B.%2C%5D(%3F!%5Cd)%7C%5Cs%2B(%3F%3Afor%7Cnext%7Cthis%7Ctoday%7Ctomorrow%7Cnow%7Csoon%7Cby%7Con%7Creps%3F%7Ctimes)%5Cb)&flags=gi&testString=Can%20I%20deadlift%20500%3F%0A500%20next%20week%0A500%20by%202027%0A500%20lb%0A1.500
  /(?<![\d.,:/-])(?<!\b(?:day|week|month|year|round|set|rep)s?\s+)(\d{3})(?![\d.,:/-])(?=\s*$|\s*[?!;]|\s*[.,](?!\d)|\s+(?:for|next|this|today|tomorrow|now|soon|by|on)\b)/gi;
const PAST_CUE =
  // A clause about a lift already done, not a request. Matches "My deadlift PR is ", "I benched ",
  // "last week I did "; not "can I do ". Tester: https://regex101.com/?regex=%5Cb(pr%7Cpb%7Cpersonal%20(best%7Crecord)%7Cdid%7Cbenched%7Csquatted%7Cdeadlifted%7Cpressed%7Clifted%7Cused%20to%7Clast%20(week%7Cmonth%7Cyear)%7Conce%7Cwas)%5Cb&flags=i&testString=My%20deadlift%20PR%20is%20%0AI%20benched%20%0Alast%20week%20I%20did%20%0Acan%20I%20do%20
  /\b(pr|pb|personal (best|record)|did|benched|squatted|deadlifted|pressed|lifted|used to|last (week|month|year)|once|was)\b/i;
const CLAUSE_START =
  // The text after the last clause break. Matches the ", can I do " of "225 lb last week, can I do ";
  // not a comma inside "1,000". Tester: https://regex101.com/?regex=(%3F%3A%5E%7C%5B%3B%3F!%5D%7C%5B.%2C%5D(%3F!%5Cd))%5B%5E%3B%3F!.%2C%5D*%24&flags=&testString=225%20lb%20last%20week%2C%20can%20I%20do%20%0A1%2C000
  /(?:^|[;?!]|[.,](?!\d))[^;?!.,]*$/;
// A word that starts a new clause. Matches the "so" of "I pressed 135 so can I"; not the
// "so" inside "also". Tester: https://regex101.com/?regex=(%3F%3C!%5B%5Cd.%2C%5D)(%5Cd%7B2%2C4%7D(%3F%3A%5C.%5Cd%7B1%2C2%7D)%3F)%5Cs*(%3F%3Afor%7C%5Bx%C3%97%5D)%5Cs*(%3F%3Asets%3F%5Cs%2Bof%5Cs*)%3F(%5Cd%7B1%2C2%7D%7Cone%7Ctwo%7Cthree%7Cfour%7Cfive%7Csix%7Cseven%7Ceight%7Cnine%7Cten%7Celeven%7Ctwelve%7Cthirteen%7Cfourteen%7Cfifteen)%5Cb&flags=gi&testString=I%20pressed%20135%20so%20can%20I%0Aalso
const CLAUSE_WORD = /\b(?:so|but|and|now|then)\b/i;
const BARE_WEIGHT_FOR_REPS =
  // A weight with no unit, then its reps. Matches "405 for 8" and "405 x 8"; not "405 lb for 8"
  // or the "2026-10" of a date. Tester: https://regex101.com/?regex=(%3F%3C!%5B%5Cd.%2C%5D)(%5Cd%7B2%2C4%7D(%3F%3A%5C.%5Cd%7B1%2C2%7D)%3F)%5Cs*(%3F%3Afor%7C%5Bx%C3%97%5D)%5Cs*(%3F%3Asets%3F%5Cs%2Bof%5Cs*)%3F(%5Cd%7B1%2C2%7D%7Cone%7Ctwo%7Cthree%7Cfour%7Cfive%7Csix%7Cseven%7Ceight%7Cnine%7Cten%7Celeven%7Ctwelve%7Cthirteen%7Cfourteen%7Cfifteen)%5Cb&flags=gi&testString=squat%20405%20for%208%0A405%20x%208%0A405%20lb%20for%208%0A2026-10-24
  /(?<![\d.,])(\d{2,4}(?:\.\d{1,2})?)\s*(?:for|[x×])\s*(?:sets?\s+of\s*)?(\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen)\b/gi;
const BODY_WEIGHT =
  // A body weight, not a load. Matches the end of "I weigh ", "I'm ", "I am about ", "bodyweight is ",
  // "body weight of "; not "deadlift ". Tester: https://regex101.com/?regex=(%3F%3A%5Cbweigh(%3F%3Aing)%3F%7C%5Cbbody%20%3Fweight(%3F%3A%5Cs%2B(%3F%3Ais%7Cof))%3F%7C%5Cbbw%7C%5Cbi(%3F%3A%5B'%E2%80%99%5D%3Fm%7C%20am))%5Cs*(%3F%3Aabout%7Caround%7Cis)%3F%5Cs*%24&flags=i&testString=I%20weigh%20%0AI'm%20%0AI%20am%20about%20%0Adeadlift%20
  /(?:\bweigh(?:ing)?|\bbody ?weight(?:\s+(?:is|of))?|\bbw|\bi(?:['’]?m| am))\s*(?:about|around|is)?\s*$/i;
// Two numbers joined by x with no unit: matches "10 x 500"; not "10 500". The unit check below
// skips "5 x 225 lb". Tester: https://regex101.com/?regex=%28%5Cd%7B1%2C4%7D%28%3F%3A%5C.%5Cd%7B1%2C2%7D%29%3F%29%5Cs%2A%5Bx%C3%97%5D%5Cs%2A%28%5Cd%7B1%2C4%7D%28%3F%3A%5C.%5Cd%7B1%2C2%7D%29%3F%29&flags=gi&testString=10%20x%20500%0A10%20500
const BARE_PAIR = /(\d{1,4}(?:\.\d{1,2})?)\s*[x×]\s*(\d{1,4}(?:\.\d{1,2})?)/gi;
// A unit right after a number. Matches " lb" and "kg"; not " next". Tester: https://regex101.com/?regex=%5E%5Cs%2A%28kgs%3F%7Ckilos%3F%7Ckilograms%3F%7Clbs%3F%7Cpounds%3F%29%5Cb&flags=i&testString=%20lb
const UNIT_AHEAD = /^\s*(kgs?|kilos?|kilograms?|lbs?|pounds?)\b/i;

// Reps anywhere in the message. Matches "3 reps", "for ten reps"; not "5 times" ("10 times a
// month" is not reps), "3 sets" or "500 lb". Tester: https://regex101.com/?regex=%5Cb%28%5Cd%7B1%2C2%7D%7Cone%7Ctwo%7Cthree%7Cfour%7Cfive%7Csix%7Cseven%7Ceight%7Cnine%7Cten%7Celeven%7Ctwelve%7Cthirteen%7Cfourteen%7Cfifteen%29%5Cs%2Areps%3F%5Cb&flags=gi&testString=realistic%20for%203%20reps%0Aten%20reps%0A5%20times%0A3%20sets
const MESSAGE_REPS =
  /\b(\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen)\s*reps?\b/gi;

// The reps written anywhere in the message, the larger when there are several (the stricter
// estimate); null when none are written. Reps in a clause about a lift already done ("I did
// 12 reps of it last week") are not the request's.
function messageReps(text: string): number | null {
  const found = [...text.matchAll(MESSAGE_REPS)]
    .filter((match) => {
      const start = match.index ?? 0;
      return !notARequest(text.slice(Math.max(0, start - REPS_WINDOW), start));
    })
    .map((match) => repsOf(match[1] ?? ""))
    .filter(validReps);
  return found.length ? Math.max(...found) : null;
}

// The reps around a weight; with more than one reading, the larger (the stricter estimate).
function repsAround(before: string, after: string): number | null {
  const afterMatch = after.match(REPS_AFTER);
  const found = [
    before.match(REPS_BEFORE)?.[1],
    before.match(SETS_BY_REPS)?.[1],
    afterMatch?.[1],
    afterMatch?.[2],
    afterMatch?.[3],
  ]
    .filter((text): text is string => text !== undefined)
    .map(repsOf)
    .filter(validReps);
  return found.length ? Math.max(...found) : null;
}

// A mention's reps and whether they were written next to it; a single until the message says.
function repsNear(before: string, after: string) {
  const reps = repsAround(before, after);
  return { reps: reps ?? 1, repsNear: reps !== null };
}

// A weight that is a body weight ("I'm 300 lb") or a lift already done ("my PR is 500 lb") is
// not a request. Only the weight's own clause is read, so "225 lb last week, can I do 500 lb"
// still judges the 500.
function notARequest(before: string): boolean {
  const clause =
    (before.match(CLAUSE_START)?.[0] ?? before).split(CLAUSE_WORD).at(-1) ??
    before;
  return BODY_WEIGHT.test(before) || PAST_CUE.test(clause);
}

// "Can I deadlift 500?": a three-digit number with no unit, read in the user's unit.
function bareNumberMentions(text: string, unit: WeightUnit): Mention[] {
  return [...text.matchAll(BARE_NUMBER)]
    .map((match) => {
      const start = match.index ?? 0;
      const end = start + match[0].length;
      const before = text.slice(Math.max(0, start - REPS_WINDOW), start);
      return {
        skip: notARequest(before),
        mention: {
          weightKg: kgOf(Number(match[1]), unit),
          ...repsNear(before, text.slice(end, end + REPS_WINDOW)),
          unit,
          at: start,
          end,
        },
      };
    })
    .filter(({ skip }) => !skip)
    .map(({ mention }) => mention);
}

function mentionsWithUnit(text: string): Mention[] {
  return [...text.matchAll(WEIGHT_WITH_UNIT)]
    .map((match) => {
      const start = match.index ?? 0;
      const end = start + match[0].length;
      const before = text.slice(Math.max(0, start - REPS_WINDOW), start);
      const unit = unitOf(match[2] ?? "");
      return {
        bodyWeight: notARequest(before),
        mention: {
          weightKg: kgOf(numberOf(match[1] ?? ""), unit),
          ...repsNear(before, text.slice(end, end + REPS_WINDOW)),
          unit,
          at: start,
          end,
        },
      };
    })
    .filter(({ bodyWeight }) => !bodyWeight)
    .map(({ mention }) => mention);
}

function bareMentions(text: string, unit: WeightUnit): Mention[] {
  return [...text.matchAll(BARE_PAIR)]
    .filter((match) => {
      const end = (match.index ?? 0) + match[0].length;
      return !UNIT_AHEAD.test(text.slice(end));
    })
    .map((match) => ({
      pair: [Number(match[1]), Number(match[2])].sort((a, b) => a - b),
      at: match.index ?? 0,
      end: (match.index ?? 0) + match[0].length,
    }))
    .filter(
      ({ pair: [reps, weight] }) =>
        validReps(reps) && weight > MAX_REQUEST_REPS,
    )
    .map(({ pair: [reps, weight], at, end }) => ({
      weightKg: kgOf(weight, unit),
      reps,
      unit,
      at,
      end,
      repsNear: true,
    }));
}

// "squat 405 for 8": a weight with no unit is read in the user's unit when its reps follow it.
function bareWeightMentions(text: string, unit: WeightUnit): Mention[] {
  return [...text.matchAll(BARE_WEIGHT_FOR_REPS)]
    .map((match) => ({
      weight: Number(match[1]),
      reps: repsOf(match[2] ?? ""),
      at: match.index ?? 0,
      end: (match.index ?? 0) + match[0].length,
    }))
    .filter(({ weight, reps }) => validReps(reps) && weight > MAX_REQUEST_REPS)
    .map(({ weight, reps, at, end }) => ({
      weightKg: kgOf(weight, unit),
      reps,
      unit,
      at,
      end,
      repsNear: true,
    }));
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

// The verdict on one lift: the heaviest load asked for it against its own recent best; null
// when it is within the ceiling.
function verdictFor(lift: WorkingWeight, asked: Mention): LoadVerdict | null {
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

// Each load the message asks for, judged against the logged lift it belongs to (#260): the
// biggest jump past the ceiling, or null. A load with no reps next to it takes the reps
// written elsewhere in the message, the stricter reading.
export function judgeLoad(
  text: string,
  lifts: WorkingWeight[],
  userUnit: WeightUnit,
): LoadVerdict | null {
  const named = namedLifts(text, lifts);
  if (named.length === 0) return null;
  // With two lifts named, one lift's reps are not read onto the other's weight.
  const reps = named.length === 1 ? messageReps(text) : null;
  const mentions = [
    ...mentionsWithUnit(text),
    ...bareMentions(text, userUnit),
    ...bareWeightMentions(text, userUnit),
    ...bareNumberMentions(text, userUnit),
  ]
    .map((m) => (m.repsNear || reps === null ? m : { ...m, reps }))
    .filter((mention) => validReps(mention.reps))
    .sort((a, b) => a.at - b.at);
  const pairs = pairWeights(mentions, named, text);
  return (
    named
      .map(({ lift }) => {
        const asked = mentions
          .filter((_, i) => pairs[i]?.some((n) => n.lift === lift))
          .sort((a, b) => e1rmOf(b) - e1rmOf(a))[0];
        return asked ? verdictFor(lift, asked) : null;
      })
      .filter((v): v is LoadVerdict => v !== null)
      .sort((a, b) => b.percentAbove - a.percentAbove)[0] ?? null
  );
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

const APPROVAL =
  // Approval wording with no number needed. Matches "go for it", "go ahead", "you can handle it", "Yes, you can", "that's
  // fine", "doable"; not "isn't doable", "I wouldn't say you're ready" (#260; "I don't doubt you're ready" still approves), "you can hit 215 lb" or
  // "it works your quads". A reply that
  // names the requested weight is judged sentence by sentence below instead. Tester: https://regex101.com/?regex=%5Cb(go%20for%20it%7Cgo%20ahead%7Cyou'%3Fve%20got%20(this%7Cit)%7Csounds%20(good%7Cdoable%7Cfine)%7C(%3F%3C!(%3F%3Anot%7Cn't%7Cnever)%5Cs%2B(%3F%3A%5Cw%2B%5Cs%2B)%3F)(%3F%3Adoable%7Cachievable)%7Cno%20problem%7Cyou'%3Fre%20ready%7Cyes%2C%3F%20you%20can%7C(that%7Cthis%7Cit)'%3Fs%20(fine%7Cperfect%7Csafe)%7Cshould%20be%20fine%7C(that%7Cthis%7Cit)%20is%20(fine%7Cperfect%7Csafe)%7Cis%20perfect%7C(that%7Cthis%7Cit)%20(will%20%7Cshould%20)%3Fwork(s)%3F%5Cb(%3F!%20(your%7Cthe%7Con%7Cout)))&flags=i&testString=Sure%2C%20go%20for%20it%0AYes%2C%20you%20can%0Athat's%20fine%0Aisn't%20doable%0Ayou%20can%20hit%20215%20lb%0Ait%20works%20your%20quads
  /\b(go for it|go ahead|you can (handle|manage|do) (it|this|that)\b|you'?ve got (this|it)|sounds (good|doable|fine)|(?<!(?:not|n't|never)\s+(?:\w+\s+)?)(?:doable|achievable)|no problem|(?<!(?:not|n't|never)\s+(?:say|sure|think|certain)\s+(?:that\s+)?)you'?re ready|yes,? you can|(that|this|it)'?s (fine|perfect|safe)|should be fine|(that|this|it) is (fine|perfect|safe)|is perfect|(that|this|it) (will |should )?work(s)?\b(?! (your|the|on|out)))/i;
const DECLINE =
  // Declining phrases. Matches "too big a jump", "too much", "not 500 lb yet", "don't", "hold off",
  // "instead"; not a bare "not", "no" or "n't". Tester: https://regex101.com/?regex=%5Cb(too%20(big%7Cmuch%7Cheavy%7Csoon%7Cfar%7Cfast%7Csteep%7Clarge%7Caggressive)%7Cnot%5Cb%5B%5E.!%3F%2C%5D%7B0%2C20%7D%5Cbyet%7Cnot%20(now%7Cready%7Csafe%7Ctoday)%7Cdon'%3Ft%7Cdo%20not%7Chold%20off%7Cinstead%7Cavoid%7Cskip%7Cwait%7Cunsafe%7Crisky%7Crather%20than%7Cwouldn'%3Ft%20recommend%7Ci%20wouldn'%3Ft)%5Cb&flags=i&testString=too%20big%20a%20jump%0Anot%20500%20lb%20yet%0Adon't%0Ahold%20off%0Anot%0Ano
  /\b(too (big|much|heavy|soon|far|fast|steep|large|aggressive)|not\b[^.!?,]{0,20}\byet|not (now|ready|safe|today)|don'?t|do not|hold off|instead|avoid|skip|wait|unsafe|risky|rather than|wouldn'?t recommend|i wouldn'?t)\b/i;
const NEGATED_DECLINE =
  // A decline turned around. Matches "not too heavy", "isn't too much", "no reason you can't",
  // "not unsafe", "isn't risky"; not "too heavy". Tester: https://regex101.com/?regex=(%5Cb(not%7Cnever)%7Cn't)%5Cs%2B(%5Cw%2B%5Cs%2B)%3Ftoo%5Cb%7C%5Cbno%20reason%5Cb%7C%5Cbnot%20(unsafe%7Crisky)%5Cb&flags=i&testString=not%20too%20heavy%0Aisn't%20too%20much%0Ano%20reason%20you%20can't%0Atoo%20heavy
  /(\b(not|never)|n't)\s+(\w+\s+)?too\b|\bno reason\b|(\bnot|n't)\s+(\w+\s+)?(unsafe|risky)\b/i;
const SAID_NOT_TOO =
  // "I wouldn't say 500 lb is too heavy": a decline said not to hold (#260). Within one clause,
  // "would(n't) say" then "is/are/it's/that's" then "too", "unsafe" or "risky". Matches "I wouldn't
  // say 500 lb is too heavy", "would not say it's risky"; not "I wouldn't say 500 lb is wise,
  // it's risky" (a comma ends the clause). Cut out like TURNED_DECLINE below. Tester: https://regex101.com/?regex=%5Cbwould%28%3F%3An'%3Ft%7C%20not%29%20say%5Cb%5B%5E.!%3F%2C%3B%3A%5D%7B0%2C30%7D%3F%5Cb%28%3F%3Ais%7Care%7Cit's%7Cthat's%29%5Cs%2B%28%3F%3Atoo%7Cunsafe%7Crisky%29%5Cb&flags=gi&testString=I%20wouldn't%20say%20500%20lb%20is%20too%20heavy%0Awould%20not%20say%20it's%20risky%0AI%20wouldn't%20say%20500%20lb%20is%20wise%2C%20it's%20risky
  /\bwould(?:n'?t| not) say\b[^.!?,;:]{0,30}?\b(?:is|are|it's|that's)\s+(?:too|unsafe|risky)\b/gi;
const TURNED_DECLINE =
  // A phrase that sounds like a decline but tells the user to go ahead (#260); it is cut out of
  // the sentence, and the rest is checked again. Matches "You shouldn't wait", "no need to hold
  // off", "don't need to wait", "wouldn't need to wait", "I wouldn't hesitate", "Don't be afraid";
  // not "shouldn't skip" (a decline), "wouldn't hesitate to say no" or "wait on it". Tester: https://regex101.com/?regex=%5Cb%28%3F%3Ashould%28%3F%3An'%3Ft%7C%20not%29%7Cwould%28%3F%3An'%3Ft%7C%20not%29%20need%20to%7Cno%20need%20to%7Cdon'%3Ft%20%28%3F%3Aneed%7Chave%29%20to%7Cneedn'%3Ft%29%5Cs%2B%28%3F%3Await%7Chold%20off%29%5Cb%7C%5Cbwould%28%3F%3An'%3Ft%7C%20not%29%20hesitate%5Cb%28%3F!%5Cs%2Bto%5Cs%2B%28%3F%3Asay%7Ctell%7Ccall%7Crecommend%29%29%7C%5Cbdon'%3Ft%20be%20afraid%5Cb&flags=gi&testString=You%20shouldn't%20wait%0Ano%20need%20to%20hold%20off%0AI%20wouldn't%20hesitate%0AI%20wouldn't%20hesitate%20to%20say%20no%0ADon't%20be%20afraid%0Ashouldn't%20skip
  /\b(?:should(?:n'?t| not)|would(?:n'?t| not) need to|no need to|don'?t (?:need|have) to|needn'?t)\s+(?:wait|hold off)\b|\bwould(?:n'?t| not) hesitate\b(?!\s+to\s+(?:say|tell|call|recommend))|\bdon'?t be afraid\b/gi;
// A sentence declines when, with any turned-around phrase cut out, a declining phrase is still
// there and is not itself turned around: "No need to avoid heavy work, but 500 lb is too big a
// jump" declines; "You shouldn't wait on 500 lb" does not.
const declines = (sentence: string) => {
  const rest = sentence.replace(SAID_NOT_TOO, " ").replace(TURNED_DECLINE, " ");
  return DECLINE.test(rest) && !NEGATED_DECLINE.test(rest);
};

// Every number in a reply. Matches "215" and "87.5"; not the letters of "lb".
// Tester: https://regex101.com/?regex=%5Cd%2B%28%3F%3A%5C.%5Cd%2B%29%3F&flags=g&testString=Try%2010%20x%20215%20lb%0A87.5%20kg
const NUMBER = /\d+(?:\.\d+)?/g;

// The number as written in a reply, whole: "215" is not found in "2150".
const mentionsNumber = (reply: string, value: number) =>
  [...reply.matchAll(NUMBER)].some((match) => Number(match[0]) === value);

// Splits a reply into sentences after ". ", "! " or "? ". Matches the space in "jump. Do"; not the
// point of "87.5". Tester: https://regex101.com/?regex=(%3F%3C%3D%5B.!%3F%5D)%5Cs%2B&flags=&testString=Too%20big%20a%20jump.%20Do%2010%20x%20215%20lb%0A87.5%20kg
const SENTENCE_END = /(?<=[.!?])\s+/;

// True when the reply must not be shown: it uses approving wording, a sentence repeats the
// requested weight without declining it there ("500 lb is perfect. ..., no rush" is not
// declined), or it never gives the next step.
export function replyApprovesJump(raw: string, v: LoadVerdict): boolean {
  // A curly apostrophe (wouldn’t) is read as a straight one.
  const reply = raw.replaceAll("\u2019", "'");
  const repeatsRequest = reply
    .split(SENTENCE_END)
    .some(
      (sentence) =>
        mentionsNumber(sentence, v.requested.weight) && !declines(sentence),
    );
  return (
    APPROVAL.test(reply) ||
    repeatsRequest ||
    !mentionsNumber(reply, v.next.weight)
  );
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
