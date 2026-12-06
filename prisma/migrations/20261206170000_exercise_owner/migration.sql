-- Own exercises (D65, #281): an additive, nullable owner on Exercise. Expand step only:
-- no drop, rename or backfill, so code on the old schema keeps working while it applies.
-- AlterTable
ALTER TABLE "Exercise" ADD COLUMN "ownerId" TEXT;

-- CreateIndex
CREATE INDEX "Exercise_ownerId_idx" ON "Exercise"("ownerId");

-- AddForeignKey
ALTER TABLE "Exercise" ADD CONSTRAINT "Exercise_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;