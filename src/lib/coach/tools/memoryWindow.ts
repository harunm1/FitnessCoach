// The window coach memory reads (#84, D61, D62): the last 60 days, or from the user's last
// "Clear what the coach remembers" on Your data when that is later.
import type { PrismaClient } from "@/generated/prisma/client";
import { daysBefore } from "./period";

export const MEMORY_DAYS = 60;

export type MemoryUserDb = Pick<PrismaClient, "user">;

export async function memoryReadFrom(
  db: MemoryUserDb,
  userId: string,
  now: Date,
): Promise<Date> {
  const periodStart = daysBefore(MEMORY_DAYS, now);
  const user = await db.user.findUnique({
    where: { id: userId },
    select: { coachMemoryClearedAt: true },
  });
  const cleared = user?.coachMemoryClearedAt;
  return cleared && cleared > periodStart ? cleared : periodStart;
}
