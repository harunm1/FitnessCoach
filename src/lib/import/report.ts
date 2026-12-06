// What an import left out and why (live feedback 24 Nov, item 8). The save step already knows
// the counts; this keeps them with the names that were skipped, so the result panel can say
// "868 timed sets have no reps" instead of the page silently resetting. It also lists the
// titles kept as the user's own exercises (D65, #281), which are saved, not left out.

export const MAX_NAMES_LISTED = 10;

export type ImportReport = {
  skippedWarmups: number; // warm-up sets, never imported
  skippedTimedSets: number; // sets with no reps (a time, not a count)
  skippedNames: string[]; // unmatched names that ended up with no exercise at all
  moreSkippedNames: number; // names beyond the ones listed
  ownNames: string[]; // unmatched names saved as the user's own exercises
  moreOwnNames: number; // names beyond the ones listed
};

// The first names, and how many more there are.
function listed(names: string[]): [string[], number] {
  return [
    names.slice(0, MAX_NAMES_LISTED),
    Math.max(0, names.length - MAX_NAMES_LISTED),
  ];
}

export function buildImportReport(input: {
  skippedWarmups: number;
  skippedRows: number;
  unmatched: string[];
  mapping: Record<string, string>;
  keptAsOwn: string[];
}): ImportReport {
  // Own keys only: a title like "constructor" must not find a method on Object.prototype.
  const dropped = input.unmatched.filter(
    (title) => !Object.hasOwn(input.mapping, title),
  );
  const [skippedNames, moreSkippedNames] = listed(dropped);
  const [ownNames, moreOwnNames] = listed(input.keptAsOwn);
  return {
    skippedWarmups: input.skippedWarmups,
    skippedTimedSets: input.skippedRows,
    skippedNames,
    moreSkippedNames,
    ownNames,
    moreOwnNames,
  };
}
