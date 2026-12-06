// getPlanChanges (#84, D62): when the user's plan changed and where the new plan came from,
// from their own Plan rows. A coach plan's name is model-written, so no name is shown.
import type { PlanSource, PrismaClient } from "@/generated/prisma/client";
import { MEMORY_DAYS, memoryReadFrom } from "./memoryWindow";
import { dayLabel, lastDays } from "./period";
import type { ToolResult } from "./types";

export const MAX_PLAN_CHANGES = 5;

type PlanChange = { createdAt: Date; source: PlanSource; trainingDays: number };

const FROM: Record<PlanSource, string> = {
  COACH: " from the coach",
  TEMPLATE: " from a program template",
  DEFAULT: ", rule-based",
};

const NO_PLAN_CHANGES_LINE = "No plan changes in this period.";

// The change lines alone, for Your data.
export const planChangeLinesOnly = (lines: string[]) =>
  lines.filter((line) => line !== NO_PLAN_CHANGES_LINE);

export function planChangesResult(plans: PlanChange[], now: Date): ToolResult {
  const newest = [...plans]
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
    .slice(0, MAX_PLAN_CHANGES);
  return {
    name: "getPlanChanges",
    period: lastDays(MEMORY_DAYS, now),
    lines:
      newest.length === 0
        ? [NO_PLAN_CHANGES_LINE]
        : newest.map(
            ({ createdAt, source, trainingDays }) =>
              `${dayLabel(createdAt)}: new plan${FROM[source]}, ${trainingDays} training days a week.`,
          ),
  };
}

export type PlanChangesDb = Pick<PrismaClient, "plan" | "user">;

// Only this user's plans; the user id comes from the session (D43).
export async function getPlanChanges(
  db: PlanChangesDb,
  userId: string,
  now: Date,
): Promise<ToolResult> {
  const rows = await db.plan.findMany({
    where: {
      userId,
      createdAt: { gte: await memoryReadFrom(db, userId, now) },
    },
    orderBy: { createdAt: "desc" },
    take: MAX_PLAN_CHANGES,
    select: {
      createdAt: true,
      source: true,
      _count: { select: { days: { where: { kind: { not: "REST" } } } } },
    },
  });
  return planChangesResult(
    rows.map((row) => ({
      createdAt: row.createdAt,
      source: row.source,
      trainingDays: row._count.days,
    })),
    now,
  );
}
