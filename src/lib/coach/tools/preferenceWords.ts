// What a message says the user likes or wants to avoid (#84, D62). Only words from the fixed
// list below count, and only after one of the listed verbs ("I like", "I hate"...) in the same
// clause. The result is the list's own labels, so nothing the user typed reaches the prompt.

export type Stance = "like" | "dislike";
export type Preference = { label: string; stance: Stance };

// Verbs, as words. A negated verb ("I don't hate") matches none of them and is skipped.
const STANCE_PHRASES: [string, Stance][] = [
  ["i like", "like"],
  ["i love", "like"],
  ["i enjoy", "like"],
  ["i prefer", "like"],
  ["i really like", "like"],
  ["i really love", "like"],
  ["i really enjoy", "like"],
  ["i hate", "dislike"],
  ["i dislike", "dislike"],
  ["i don't like", "dislike"],
  ["i do not like", "dislike"],
  ["i really don't like", "dislike"],
  ["i really hate", "dislike"],
  ["i can't stand", "dislike"],
  ["i cannot stand", "dislike"],
  ["i'd rather not", "dislike"],
  ["i would rather not", "dislike"],
];

// The list: a label and the spellings that mean it. Ours, not a validated vocabulary (D62).
const VOCABULARY: [string, string[]][] = [
  ["squats", ["squat", "squats", "squatting"]],
  ["deadlifts", ["deadlift", "deadlifts", "deadlifting"]],
  ["bench press", ["bench press", "bench pressing", "bench"]],
  ["overhead press", ["overhead press", "shoulder press", "ohp"]],
  ["lunges", ["lunge", "lunges"]],
  [
    "pull-ups",
    ["pull-up", "pull-ups", "pullup", "pullups", "pull up", "pull ups"],
  ],
  [
    "chin-ups",
    ["chin-up", "chin-ups", "chinup", "chinups", "chin up", "chin ups"],
  ],
  [
    "push-ups",
    ["push-up", "push-ups", "pushup", "pushups", "push up", "push ups"],
  ],
  ["rows", ["row", "rows"]],
  ["curls", ["curl", "curls"]],
  ["planks", ["plank", "planks"]],
  ["burpees", ["burpee", "burpees"]],
  ["barbell", ["barbell", "barbells"]],
  ["dumbbells", ["dumbbell", "dumbbells"]],
  ["kettlebells", ["kettlebell", "kettlebells"]],
  ["machines", ["machine", "machines"]],
  ["running", ["running", "jogging", "runs"]],
  ["cycling", ["cycling", "biking", "spin class"]],
  ["swimming", ["swimming"]],
  ["cardio", ["cardio"]],
  ["intervals", ["intervals", "interval training", "hiit"]],
];

const CLAUSE_MARKS = new Set([".", "!", "?", ";", ",", "\n"]);
const CLAUSE_WORDS = new Set(["but", "although", "though", "while", "whereas"]);
const isWordChar = (char: string) =>
  (char >= "a" && char <= "z") ||
  (char >= "0" && char <= "9") ||
  char === "'" ||
  char === "-";

// A word ends: a clause word ("but") starts a new clause, any other word joins the current one.
// The scan owns its arrays and appends in place, so a message is read in linear time.
function addWord(found: string[][], word: string): string[][] {
  if (word === "") return found;
  if (CLAUSE_WORDS.has(word)) found.push([]);
  else found[found.length - 1].push(word);
  return found;
}

type Scan = { found: string[][]; word: string };

// One character: part of a word, or the end of one (and of a clause, at punctuation).
function scanChar({ found, word }: Scan, char: string): Scan {
  if (isWordChar(char)) return { found, word: word + char };
  const ended = addWord(found, word);
  if (CLAUSE_MARKS.has(char)) ended.push([]);
  return { found: ended, word: "" };
}

// Lower-case words, split into clauses at punctuation and at "but", "although"...
function clauses(text: string): string[][] {
  const chars = [...text.toLowerCase().replaceAll("’", "'")];
  const start: Scan = { found: [[]], word: "" };
  const { found, word } = chars.reduce(scanChar, start);
  return addWord(found, word).filter((clause) => clause.length > 0);
}

const words = (phrase: string) => phrase.split(" ");

const startsAt = (tokens: string[], at: number, phrase: string[]) =>
  phrase.every((part, i) => tokens[at + i] === part);

const PHRASES = STANCE_PHRASES.map(([phrase, stance]) => ({
  stance,
  parts: words(phrase),
})).sort((a, b) => b.parts.length - a.parts.length);

// The first listed verb in the clause, the longest when two start at the same word.
function stanceIn(tokens: string[]): { stance: Stance; after: number } | null {
  const at = tokens.findIndex((_, i) =>
    PHRASES.some(({ parts }) => startsAt(tokens, i, parts)),
  );
  if (at < 0) return null;
  const match = PHRASES.find(({ parts }) => startsAt(tokens, at, parts));
  return match
    ? { stance: match.stance, after: at + match.parts.length }
    : null;
}

const SPELLINGS = VOCABULARY.flatMap(([label, forms]) =>
  forms.map((form) => ({ label, parts: words(form) })),
).sort((a, b) => b.parts.length - a.parts.length);

type LabelScan = { labels: string[]; skipUntil: number };

// Every listed label in the words, longest spelling first, each word used once.
function labelsIn(tokens: string[]): string[] {
  return tokens.reduce<LabelScan>(
    ({ labels, skipUntil }, _, at) => {
      if (at < skipUntil) return { labels, skipUntil };
      const match = SPELLINGS.find(({ parts }) => startsAt(tokens, at, parts));
      if (!match) return { labels, skipUntil };
      const known = labels.includes(match.label);
      return {
        labels: known ? labels : [...labels, match.label],
        skipUntil: at + match.parts.length,
      };
    },
    { labels: [], skipUntil: 0 },
  ).labels;
}

export function preferencesIn(text: string): Preference[] {
  return clauses(text).flatMap((tokens) => {
    const found = stanceIn(tokens);
    if (!found) return [];
    return labelsIn(tokens.slice(found.after)).map((label) => ({
      label,
      stance: found.stance,
    }));
  });
}
