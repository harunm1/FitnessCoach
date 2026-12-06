// Which exercise rows a read may return (D65, #281). The library is shared; a row with an
// owner is one user's own exercise, kept from an import, and only that user may see it.
// Every `exercise` read uses one of these two filters.
import type { Prisma } from "@/generated/prisma/client";

// For reads that build a plan, brief the coach or fill the body map: an own row has no
// muscles, cues or images to work from, so these stay on the shared library.
export const SHARED_EXERCISES = {
  ownerId: null,
} satisfies Prisma.ExerciseWhereInput;

// For reads where the user picks, logs or matches an exercise: the library and their own.
export function sharedOrOwn(userId: string): Prisma.ExerciseWhereInput {
  if (userId === "") throw new Error("sharedOrOwn needs the session user id");
  return { OR: [{ ownerId: null }, { ownerId: userId }] };
}
