// Plain data for the history pages (D29). load.ts fills these from Prisma, so the
// pages, components and view helpers never touch the database.

export type HistorySet = {
  setNumber: number;
  reps: number;
  weightKg: number | null;
  rpe: number | null; // rate of perceived exertion, 1 to 10, when logged
};

export type HistoryRow = {
  id: number;
  name: string;
  startedAt: Date;
  minutes: number | null; // null: left open, not timed (B1)
  sets: number;
  imported: boolean; // read from another app's export (#131)
  // A run's distance and time, so its card shows distance and pace, not sets.
  run: { distanceKm: number; seconds: number | null } | null;
};

export type HistoryPage = { rows: HistoryRow[]; hasNext: boolean };

export type WorkoutDetail = {
  id: number;
  name: string;
  startedAt: Date;
  minutes: number | null; // null: left open, not timed (B1)
  imported: boolean;
  notes: string | null; // an imported workout's notes are its title, so null here
  run: { distanceKm: number; seconds: number; rpe: number | null } | null;
  volumeKg: number; // reps times weight, summed over the weighted sets
  recordExerciseIds: string[]; // exercises whose top weight beat every earlier workout
  exercises: { id: string; name: string; sets: HistorySet[] }[];
};

export type ExerciseHistory = {
  id: string;
  name: string;
  // True when the set limit cut the list: older sets are not shown.
  olderHidden: boolean;
  // Newest workout first; sets in set order.
  workouts: { workoutId: number; startedAt: Date; sets: HistorySet[] }[];
};
