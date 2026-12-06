// What "Personalize with the coach" (#58) plans from: the user's profile and the
// exercise library. generatePlan writes strength plans only, so a running profile gets
// "running" and keeps its week; a hybrid profile (D54, #237) gets its current week, and
// the coach is asked for as many days as that week has strength days. Avoided muscles are matched from the injury
// text as onboarding does (src/app/onboarding/actions.ts); the injury text itself never
// reaches the model.
import type { PrismaClient } from "@/generated/prisma/client";
import { draftExerciseJointMappings } from "./exerciseJointMappings";
import { parseReportedJoints, type Joint } from "./jointSubstitutions";
import { cadenceOf } from "@/lib/plans/deloadSchedule";
import type { PersonalizeInputs } from "./personalize";
import { strengthDayCount, type WeekSlot } from "./personalizeWeek";
import { SHARED_EXERCISES } from "@/lib/exercises/visibility";

type Database = {
  profile: Pick<PrismaClient["profile"], "findUnique">;
  exercise: Pick<PrismaClient["exercise"], "findMany">;
  plan: Pick<PrismaClient["plan"], "findFirst">;
};

export async function loadPersonalizeInputs(
  database: Database,
  userId: string,
): Promise<PersonalizeInputs | "no-profile" | "running"> {
  const profile = await database.profile.findUnique({
    where: { userId },
    select: {
      trainingMode: true,
      daysPerWeek: true,
      equipment: true,
      injuries: true,
    },
  });
  if (!profile) return "no-profile";
  const hybrid = profile.trainingMode === "BOTH";
  if (profile.trainingMode !== "GYM" && !hybrid) return "running";
  // The verifier rejects a reply that pushes the user's deload back (D50), and a hybrid
  // week keeps its run days (D54), so the active plan is read before the library.
  const activePlan = await database.plan.findFirst({
    where: { userId, active: true },
    orderBy: { createdAt: "desc" },
    select: {
      deloadEveryWeeks: true,
      days: {
        orderBy: { dayIndex: "asc" },
        select: {
          kind: true,
          name: true,
          run: {
            select: { type: true, distanceKm: true, targetPaceSecPerKm: true },
          },
        },
      },
    },
  });
  let week: WeekSlot[] | undefined;
  if (hybrid) {
    // Without a week there are no run days to keep; the quiz builds one.
    if (!activePlan) return "no-profile";
    week = activePlan.days
      .map(toWeekSlot)
      .filter((slot): slot is WeekSlot => slot !== null);
    if (strengthDayCount(week) === 0) return "running";
  }

  // The prompt lists names (buildPlanPrompt), so the name is selected with the id.
  const everyExercise = await database.exercise.findMany({
    where: SHARED_EXERCISES, // plans use the shared library only (D65)
    select: {
      id: true,
      name: true,
      category: true,
      equipment: true,
      primaryMuscles: true,
      secondaryMuscles: true,
    },
  });
  const injuryText = (profile.injuries ?? "").toLowerCase();
  // Muscle names come from the whole library, so an injury still matches a muscle that
  // only a stretch lists.
  const muscleNames = [
    ...new Set(
      everyExercise.flatMap((exercise) => [
        ...exercise.primaryMuscles,
        ...exercise.secondaryMuscles,
      ]),
    ),
  ];
  // The quiz passes the joints the user reported as painful (onboarding/actions.ts), and
  // verifyPlan rejects a slot that loads one or has no joint mapping. Same input here.
  const reportedJoints = parseReportedJoints(profile.injuries ?? "");
  // generatePlan writes strength plans, and the verifier accepts any id in the library
  // it is given, so the coach is offered strength exercises only (the rule the starter
  // plan applies in defaultPlan.ts). Cardio and stretching would otherwise pass and be saved.
  const strength = everyExercise.filter(
    (exercise) => exercise.category.toLowerCase() === "strength",
  );
  return {
    profile: {
      daysPerWeek: week ? strengthDayCount(week) : profile.daysPerWeek,
      equipment: profile.equipment,
      avoidMuscles: muscleNames.filter((muscle) =>
        injuryText.includes(muscle.toLowerCase()),
      ),
      reportedJoints,
      ...(activePlan
        ? { scheduledDeloadEveryWeeks: cadenceOf(activePlan.deloadEveryWeeks) }
        : {}),
    },
    // With a reported joint, offer only what verifyPlan would accept, so the model is not
    // asked for exercises that are then rejected (an unmapped exercise is rejected too).
    library:
      reportedJoints.length === 0
        ? strength
        : strength.filter((exercise) =>
            safeForJoints(exercise.id, reportedJoints),
          ),
    ...(week ? { week } : {}),
  };
}

type StoredDay = {
  kind: "STRENGTH" | "RUN" | "REST";
  name: string;
  run: {
    type: Extract<WeekSlot, { kind: "RUN" }>["run"]["type"];
    // A Prisma Decimal in the database; Number() reads it.
    distanceKm: unknown;
    targetPaceSecPerKm: number | null;
  } | null;
};

// A run day is carried as it is stored. A saved coach week holds strength and run days
// only (WeekDay), so a rest day, or a run day without its run row, is left out rather
// than handed to the coach as a strength day.
function toWeekSlot(day: StoredDay): WeekSlot | null {
  if (day.kind === "STRENGTH") return { kind: "STRENGTH" };
  if (day.kind !== "RUN" || !day.run) return null;
  return {
    kind: "RUN",
    name: day.name,
    run: {
      type: day.run.type,
      distanceKm: Number(day.run.distanceKm),
      targetPaceSecPerKm: day.run.targetPaceSecPerKm,
    },
  };
}

function safeForJoints(exerciseId: string, reported: Joint[]): boolean {
  if (!Object.hasOwn(draftExerciseJointMappings, exerciseId)) return false;
  const { joints } =
    draftExerciseJointMappings[
      exerciseId as keyof typeof draftExerciseJointMappings
    ];
  return !joints.some((joint) => reported.includes(joint));
}
