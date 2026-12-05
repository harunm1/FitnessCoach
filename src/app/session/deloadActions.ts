"use server";

// "Skip this deload" on the plan view (D50, #226). Owner-only: it reads and updates only
// the signed-in user's active plan, and records a skip only during a deload week, so a
// stale tab cannot skip a later one.
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth/session";
import { skippableWeek } from "@/lib/plans/deloadSchedule";
import { prisma } from "@/lib/prisma";

export async function skipDeloadWeek(): Promise<void> {
  const user = await requireUser();
  const plan = await prisma.plan.findFirst({
    where: { userId: user.id, active: true },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      createdAt: true,
      deloadFrom: true,
      deloadEveryWeeks: true,
      deloadSkippedWeek: true,
    },
  });
  if (!plan) return;
  const week = skippableWeek(plan, new Date());
  if (week === null) return;
  // userId and active in the filter as well as the id: the row must still be this
  // user's active plan when it is written.
  await prisma.plan.updateMany({
    where: { id: plan.id, userId: user.id, active: true },
    data: { deloadSkippedWeek: week },
  });
  revalidatePath("/session");
}
