// Server Action behind "Clear what the coach remembers" on /account/data (#84, D61): from now
// on the coach reads no pain report made before this moment. Chat history is not deleted.
"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";

export async function clearCoachMemory(): Promise<void> {
  // The id comes from the session, so a user can clear only their own memory.
  const user = await requireUser();
  await prisma.user.update({
    where: { id: user.id },
    data: { coachMemoryClearedAt: new Date() },
  });
  revalidatePath("/account/data");
}
