// The coach's tools (D43), run by the server on every turn for the signed-in user only. Each
// reads rows where userId is that user; the id comes from the session, never from a message.
// The order is the order the prompt lists them in.
import type { PrismaClient } from "@/generated/prisma/client";
import { loadTrainingProfile } from "@/lib/trainingProfile/load";
import type { WorkingWeight } from "@/lib/trainingProfile/types";
import type { WeightUnit } from "@/lib/units/convert";
import { getBodyWeightTrend } from "./bodyWeightTrend";
import { getEarlierReports } from "./earlierReports";
import { getPlanChanges } from "./planChanges";
import { getRecentWorkouts } from "./recentWorkouts";
import { getStatedPreferences } from "./statedPreferences";
import { profileResults } from "./trainingProfile";
import type { ToolResult } from "./types";

export type { ToolName, ToolResult } from "./types";

export type ToolsDb = Pick<
  PrismaClient,
  "workout" | "setLog" | "bodyWeight" | "message" | "user" | "plan"
>;

// The tool results and, for the load guard (D59), the same working weights as structured data,
// from one read of the training profile.
export type CoachData = {
  results: ToolResult[];
  workingWeights: WorkingWeight[];
};

export async function loadCoachData(
  db: ToolsDb,
  userId: string,
  unit: WeightUnit,
  now: Date,
): Promise<CoachData> {
  const [profile, recent, weight, reports, preferences, planChanges] =
    await Promise.all([
      loadTrainingProfile(db, userId, now),
      getRecentWorkouts(db, userId, unit, now),
      getBodyWeightTrend(db, userId, unit, now),
      getEarlierReports(db, userId, now),
      getStatedPreferences(db, userId, now),
      getPlanChanges(db, userId, now),
    ]);
  const [training, lifts] = profileResults(profile, unit, now);
  return {
    results: [
      training,
      recent,
      lifts,
      weight,
      reports,
      preferences,
      planChanges,
    ],
    workingWeights: profile.workingWeights,
  };
}

export async function runCoachTools(
  db: ToolsDb,
  userId: string,
  unit: WeightUnit,
  now: Date,
): Promise<ToolResult[]> {
  return (await loadCoachData(db, userId, unit, now)).results;
}
