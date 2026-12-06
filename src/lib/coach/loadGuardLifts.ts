// Which logged lifts a chat message names, and which of them each weight belongs to (D59,
// #260). Split from loadGuard.ts: the words a user types for a library name, shorthand,
// equipment, and where in the message each lift is named.
import type { WorkingWeight } from "@/lib/trainingProfile/types";

// Words in a library name that a user does not type: equipment, and variant descriptors such as
// "Full" in "Barbell Full Squat". A grip or variant after " - " is dropped as well.
const UNSPOKEN_WORDS = new Set([
  "barbell",
  "dumbbell",
  "kettlebell",
  "machine",
  "cable",
  "smith",
  "ez",
  "bar",
  "trap",
  "full",
  "standard",
  "conventional",
  "flat",
]);
const VARIANT_SEPARATOR = " - ";
// Gym shorthand, read as the words of the library name.
const ALIASES: Record<string, string[]> = {
  bench: ["bench", "press"],
  benching: ["bench", "press"],
  dl: ["deadlift"],
  benched: ["bench", "press"],
  deadlifting: ["deadlift"],
  deadlifted: ["deadlift"],
  squatting: ["squat"],
  squatted: ["squat"],
  ohp: ["overhead", "press"],
  rdl: ["romanian", "deadlift"],
};
// Splits on anything but a letter or digit: "Barbell Bench-Press" gives barbell, bench, press;
// "bench" alone is not split. Tester: https://regex101.com/?regex=%5B%5Ea-z0-9%5D%2B&flags=&testString=barbell%20bench-press
const WORD_SPLIT = /[^a-z0-9]+/;
const words = (text: string) =>
  text.toLowerCase().split(WORD_SPLIT).filter(Boolean);

const neededWords = (name: string) =>
  words(name.split(VARIANT_SEPARATOR)[0] ?? name).filter(
    (word) => !UNSPOKEN_WORDS.has(word),
  );

// Equipment a message can name. With none named, "bench" means the barbell lift, as in a gym.
const EQUIPMENT = [
  "barbell",
  "dumbbell",
  "kettlebell",
  "machine",
  "cable",
  "smith",
  "ez",
  "trap",
];
const DEFAULT_EQUIPMENT = "barbell";

// Whether a lift fits the equipment the message names. With none named, only a barbell lift or
// one with no equipment in its name fits: "bench" alone means the barbell bench in a gym, so a
// logged dumbbell bench is not the user's best for it.
function equipmentFits(name: string, said: Set<string>): boolean {
  const nameEquipment = words(name).filter((word) => EQUIPMENT.includes(word));
  const named = EQUIPMENT.filter((word) => said.has(word));
  if (named.length) return nameEquipment.some((word) => named.includes(word));
  return (
    nameEquipment.length === 0 || nameEquipment.includes(DEFAULT_EQUIPMENT)
  );
}

// A lift is named when every word a user would type for it is in the message, a plural "s"
// allowed and shorthand expanded ("bench" names "Barbell Bench Press - Medium Grip", "DL"
// names "Barbell Deadlift"), and its equipment fits. When one named lift's words are all words
// of another named lift ("Deadlift" inside "Romanian Deadlift"), the more specific one stays;
// on the same words, the lower best, which is the stricter comparison.
export type NamedLift = {
  lift: WorkingWeight;
  needed: string[];
  anchors: number[];
};

// Each word of the message with where it starts, shorthand expanded. Matches "bench" and "405";
// not the spaces or punctuation between. Tester: https://regex101.com/?regex=%5Ba-z0-9%5D%2B&flags=g&testString=can%20i%20bench%2085%20kg%3F
const WORD = /[a-z0-9]+/g;
const placedWords = (text: string) =>
  [...text.toLowerCase().matchAll(WORD)].map((match) => ({
    at: match.index ?? 0,
    said: ALIASES[match[0]] ?? [match[0]],
  }));

export function namedLifts(text: string, lifts: WorkingWeight[]): NamedLift[] {
  const placed = placedWords(text);
  const said = new Set(placed.flatMap((word) => word.said));
  const has = (word: string) => said.has(word) || said.has(`${word}s`);
  // A lift is placed where its first spoken word is: "bench" for the bench press, "overhead"
  // for the overhead press, so a shared "press" does not place both.
  const saysOne = (word: { said: string[] }, needed: string[]) =>
    word.said.some((w) => w === needed[0] || w === `${needed[0]}s`);
  const named = lifts
    .map((lift) => ({ lift, needed: neededWords(lift.exerciseName) }))
    .filter(({ needed }) => needed.length > 0 && needed.every(has))
    .filter(({ lift }) => equipmentFits(lift.exerciseName, said))
    .map(({ lift, needed }) => ({
      lift,
      needed,
      anchors: placed
        .filter((word) => saysOne(word, needed))
        .map((word) => word.at),
    }))
    .sort(
      (a, b) =>
        b.needed.length - a.needed.length || a.lift.e1rmKg - b.lift.e1rmKg,
    );
  const sameWords = (a: string[], b: string[]) =>
    a.length === b.length && a.every((word) => b.includes(word));
  return named.filter(
    (candidate, i) =>
      !named.some(
        (other, j) =>
          j < i &&
          (sameWords(other.needed, candidate.needed) ||
            (other.needed.length > candidate.needed.length &&
              candidate.needed.every((word) => other.needed.includes(word)))),
      ),
  );
}

// Words that can stand between a weight and the lift it is for: "250 lb bench", "300 lb on
// bench", "add 400 lb to squat". Any other word ("and", "then") or a comma or full stop means the
// lift after the weight is not its lift.
const BETWEEN_WEIGHT_AND_LIFT = new Set([
  "on",
  "of",
  "for",
  "at",
  "the",
  "my",
  "a",
  "in",
  "to",
  "with",
  "onto",
  "into",
  "per",
  "as",
]);
const MOST_WORDS_BETWEEN = 2;
// A break between a weight and a lift after it. Matches the comma of "400 lb, deadlift" and the
// stop of "300 lb. squat"; not the spaces of "250 lb bench". Tester: https://regex101.com/?regex=%5B%2C.%3B%3A!%3F%2F%5D&flags=&testString=400%20lb%2C%20deadlift%0A300%20lb.%20squat%0A250%20lb%20bench
const BREAK = /[,.;:!?/]/;

export type Placed = { at: number; end: number };

const firstFrom = (n: NamedLift, from: number) =>
  Math.min(...n.anchors.filter((a) => a >= from));

// The lift named right after a weight ("250 lb bench", "400 lb to squat"), if one is.
function liftRightAfter(
  weight: Placed,
  named: NamedLift[],
  text: string,
): NamedLift | undefined {
  const next = named
    .map((n) => ({ n, first: firstFrom(n, weight.end) }))
    .filter(({ first }) => Number.isFinite(first))
    .sort((a, b) => a.first - b.first)[0];
  if (!next) return undefined;
  const gap = text.slice(weight.end, next.first);
  const between = [...gap.toLowerCase().matchAll(WORD)].map((m) => m[0]);
  const close =
    !BREAK.test(gap) &&
    between.length <= MOST_WORDS_BETWEEN &&
    between.every((word) => BETWEEN_WEIGHT_AND_LIFT.has(word));
  return close ? next.n : undefined;
}

// The lift named nearest before a weight, or with none before, the first one named after it.
function nearestLift(
  weight: Placed,
  named: NamedLift[],
): NamedLift | undefined {
  const before = named
    .map((n) => ({
      n,
      last: Math.max(-1, ...n.anchors.filter((a) => a < weight.at)),
    }))
    .filter(({ last }) => last >= 0)
    .sort((a, b) => b.last - a.last)[0]?.n;
  if (before) return before;
  return named
    .map((n) => ({ n, first: Math.min(...n.anchors) }))
    .sort((a, b) => a.first - b.first)[0]?.n;
}

type Pairing = {
  claimed: Set<NamedLift>;
  lastEnd: number;
  lifts: NamedLift[][];
};

// The lifts each weight belongs to, weights read in order (#260):
// 1. every lift named since the previous weight and not already claimed ("squat 400 lb,
//    deadlift 300 lb"; "squat and deadlift 400 lb" gives the 400 lb to both);
// 2. otherwise the lift named right after it ("225 lb deadlift and 400 lb bench");
// 3. otherwise the lift named nearest before it, or the first one after it.
// One named lift always gets every weight, as before #260.
export function pairWeights(
  weights: Placed[],
  named: NamedLift[],
  text: string,
): NamedLift[][] {
  return weights.reduce<Pairing>(
    ({ claimed, lastEnd, lifts }, weight) => {
      const open = named.filter((n) => !claimed.has(n));
      const since = open.filter((n) =>
        n.anchors.some((a) => a > lastEnd && a < weight.at),
      );
      const after = since.length
        ? undefined
        : liftRightAfter(weight, open, text);
      const fallback = nearestLift(weight, named);
      const mine = since.length
        ? since
        : after
          ? [after]
          : fallback
            ? [fallback]
            : [];
      [...since, ...(after ? [after] : [])].forEach((n) => claimed.add(n));
      return {
        claimed,
        lastEnd: Math.max(lastEnd, weight.end),
        lifts: [...lifts, mine],
      };
    },
    { claimed: new Set(), lastEnd: -1, lifts: [] },
  ).lifts;
}
