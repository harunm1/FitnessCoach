// The verifier: plain TypeScript, no second model (docs/ARCHITECTURE.md, The coach).
// It runs on every plan before anything is saved or shown. The schema checks shape
// and ranges; this checks the plan against the user and the exercise library:
//   - every exercise id exists in our library
//   - it fits the user's equipment and avoids reported injuries
//   - no exercise appears twice on one day
//   - the plan has as many days as the user asked for
// It returns every problem it finds, not just the first, so a regeneration prompt
// can list them all (same idea as reporting all validation errors at once in A2).
import { LIMITS, planSchema, type PlanInput } from "./schema";
import { draftExerciseJointMappings } from "./exerciseJointMappings";
import type { Joint } from "./jointSubstitutions";

export type LibraryExercise = {
  id: string;
  name?: string; // shown to the model; the plan is stored by id
  category?: string; // free-exercise-db category: strength, stretching, cardio...
  cues?: string[]; // our curated form cues; the starter plan prefers an exercise that has them (#103)
  level?: string; // BEGINNER, INTERMEDIATE or EXPERT; the starter plan prefers a fit at or below the user's
  equipment: string | null;
  primaryMuscles: string[];
  secondaryMuscles: string[];
};

// The starter plan needs each exercise's category to skip stretches (#71), so code that
// passes the library to it requires the field: TypeScript flags a caller that does not load it.
export type CategorisedExercise = LibraryExercise & { category: string };

export type VerifyProfile = {
  daysPerWeek: number;
  equipment: string[];
  // Muscle names the user reported trouble with, taken from the quiz's injury text.
  avoidMuscles: string[];
  // Joint names parsed from an explicitly painful/injured report. Optional so
  // existing callers and cached plans remain compatible.
  reportedJoints?: Joint[];
  // The user's experience (#139). The starter plan uses it; the verifier does not.
  level?: "BEGINNER" | "INTERMEDIATE" | "EXPERT";
  // The user's current deload cadence in weeks (D50). When set, a plan may bring the
  // deload sooner but not push it back. Optional, so callers without a plan check nothing.
  scheduledDeloadEveryWeeks?: number;
};

export type VerifyResult =
  { ok: true; plan: PlanInput } | { ok: false; problems: string[] };

// "body only" exercises need no equipment, so they fit everyone.
const NO_EQUIPMENT = new Set([null, "body only"]);

// The same rule the verifier applies, as a filter: the prompt offers exactly the
// exercises a plan may contain, and the rule-based plan picks from the same set.
export function fitsProfile(
  exercise: LibraryExercise,
  profile: VerifyProfile,
): boolean {
  const owned = new Set(profile.equipment.map((e) => e.toLowerCase()));
  const avoid = new Set(profile.avoidMuscles.map((m) => m.toLowerCase()));
  const hasKit =
    NO_EQUIPMENT.has(exercise.equipment) ||
    owned.has(exercise.equipment!.toLowerCase());
  const safe = ![...exercise.primaryMuscles, ...exercise.secondaryMuscles].some(
    (m) => avoid.has(m.toLowerCase()),
  );
  return hasKit && safe;
}

export function verifyPlan(
  raw: unknown,
  profile: VerifyProfile,
  library: Map<string, LibraryExercise>,
): VerifyResult {
  const parsed = planSchema.safeParse(raw);
  if (!parsed.success) {
    return {
      ok: false,
      problems: parsed.error.issues.map(
        (issue) => `${issue.path.join(".") || "plan"}: ${issue.message}`,
      ),
    };
  }
  const plan = parsed.data;
  const problems: string[] = [];

  if (plan.days.length !== profile.daysPerWeek) {
    problems.push(
      `plan has ${plan.days.length} days; the user asked for ${profile.daysPerWeek}`,
    );
  }

  const scheduled = profile.scheduledDeloadEveryWeeks;
  if (
    scheduled !== undefined &&
    plan.deloadEveryWeeks !== undefined &&
    plan.deloadEveryWeeks > scheduled
  ) {
    problems.push(
      `plan has a deload every ${plan.deloadEveryWeeks} weeks; the user's deload comes every ${scheduled} weeks and cannot be pushed back`,
    );
  }

  const owned = new Set(profile.equipment.map((e) => e.toLowerCase()));
  const avoid = new Set(profile.avoidMuscles.map((m) => m.toLowerCase()));

  plan.days.forEach((day, dayIndex) => {
    const seen = new Set<string>();
    day.exercises.forEach((slot) => {
      // Problems name the exercise as the model saw it, so a retry can fix it.
      const label = library.get(slot.exerciseId)?.name ?? slot.exerciseId;
      const where = `day ${dayIndex + 1} (${day.name}), ${label}`;
      if (seen.has(slot.exerciseId)) {
        problems.push(`${where}: appears twice on the same day`);
      }
      seen.add(slot.exerciseId);

      const exercise = library.get(slot.exerciseId);
      if (!exercise) {
        problems.push(`${where}: not in the exercise library`);
        return;
      }
      if (
        !NO_EQUIPMENT.has(exercise.equipment) &&
        !owned.has(exercise.equipment!.toLowerCase())
      ) {
        problems.push(
          `${where}: needs ${exercise.equipment}, which the user does not have`,
        );
      }
      const hits = [
        ...exercise.primaryMuscles,
        ...exercise.secondaryMuscles,
      ].filter((m) => avoid.has(m.toLowerCase()));
      if (hits.length > 0) {
        problems.push(
          `${where}: works ${hits.join(", ")}, which the user reported trouble with`,
        );
      }

      const reportedJoints = profile.reportedJoints ?? [];
      if (reportedJoints.length > 0) {
        const mapping = Object.hasOwn(
          draftExerciseJointMappings,
          slot.exerciseId,
        )
          ? draftExerciseJointMappings[
              slot.exerciseId as keyof typeof draftExerciseJointMappings
            ]
          : undefined;
        if (!mapping) {
          problems.push(
            `${where}: joint load is unmapped, so it cannot be used safely with the reported joint pain`,
          );
        } else {
          const jointHits = mapping.joints.filter((joint) =>
            reportedJoints.includes(joint),
          );
          if (jointHits.length > 0) {
            problems.push(
              `${where}: loads ${jointHits.join(", ")}, which the user reported painful`,
            );
          }
        }
      }
    });
  });

  return problems.length === 0 ? { ok: true, plan } : { ok: false, problems };
}

export { LIMITS };
