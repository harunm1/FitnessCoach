// Which titles in an imported workout are already stored in its saved copy, whatever exercise
// they were saved under (#281). A title mapped to a library exercise on one upload and kept as
// the user's own on the next arrives under a new exercise id; comparing the sets themselves
// (reps and weight, in set order) stops the repair from adding it a second time. Each stored
// exercise accounts for one title only. The cost: two different lifts in one workout with
// identical sets can stand for each other, so the repair may leave one out. Two rarer cases
// still double, both in #295: titles merged into one exercise on an earlier upload, and a swap
// where another title now maps to the exercise this one was stored under.
import type { ImportSet } from "./hevy";

export type StoredSet = {
  exerciseId: string;
  setNumber: number;
  reps: number;
  weightKg: { toString(): string } | null; // Prisma returns a Decimal, read through String()
};

type Shaped = { setNumber: number; reps: number; weightKg: unknown };

// "reps@kg" per set in set order, e.g. "15@20|14@20"; "bw" for a set with no weight.
function signature(sets: Shaped[]): string {
  return [...sets]
    .sort((a, b) => a.setNumber - b.setNumber)
    .map(
      (set) =>
        `${set.reps}@${set.weightKg === null ? "bw" : Number(String(set.weightKg))}`,
    )
    .join("|");
}

function groupBy<T>(items: T[], key: (item: T) => string): Map<string, T[]> {
  return items.reduce((groups, item) => {
    const k = key(item);
    groups.set(k, [...(groups.get(k) ?? []), item]);
    return groups;
  }, new Map<string, T[]>());
}

export function titlesAlreadyStored(
  fileSets: ImportSet[],
  stored: StoredSet[],
): Set<string> {
  const available = [
    ...groupBy(stored, (set) => set.exerciseId).values(),
  ].reduce((counts, sets) => {
    const sig = signature(sets);
    counts.set(sig, (counts.get(sig) ?? 0) + 1);
    return counts;
  }, new Map<string, number>());
  const titles = groupBy(fileSets, (set) => set.exerciseTitle);
  return new Set(
    [...titles.entries()]
      .filter(([, sets]) => {
        const sig = signature(sets);
        const left = available.get(sig) ?? 0;
        if (left === 0) return false;
        available.set(sig, left - 1);
        return true;
      })
      .map(([title]) => title),
  );
}
