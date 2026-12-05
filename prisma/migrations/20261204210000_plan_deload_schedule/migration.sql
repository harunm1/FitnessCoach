-- Scheduled deload weeks (D50, #226). Additive only: three nullable columns with no
-- default, a metadata-only change on PostgreSQL (no table rewrite). Every existing plan
-- reads as "a deload every 6 weeks from the plan's creation", so old code and old rows
-- keep working; code that does not know the columns never writes them.
-- Rollback: ALTER TABLE "Plan" DROP CONSTRAINT "Plan_deloadEveryWeeks_check",
--           DROP CONSTRAINT "Plan_deloadSkippedWeek_check";
--           ALTER TABLE "Plan" DROP COLUMN "deloadEveryWeeks", DROP COLUMN "deloadFrom",
--           DROP COLUMN "deloadSkippedWeek";

-- AlterTable
ALTER TABLE "Plan" ADD COLUMN     "deloadEveryWeeks" INTEGER,
ADD COLUMN     "deloadFrom" TIMESTAMP(3),
ADD COLUMN     "deloadSkippedWeek" INTEGER;

-- The cadence a plan may carry, 4 to 8 weeks (D50); the skipped week is a week number.
-- Adding a CHECK scans the table once under a lock; Plan holds a few rows per user and
-- every existing row is NULL here, so the scan is short and always passes.
ALTER TABLE "Plan" ADD CONSTRAINT "Plan_deloadEveryWeeks_check"
  CHECK ("deloadEveryWeeks" IS NULL OR "deloadEveryWeeks" BETWEEN 4 AND 8);
ALTER TABLE "Plan" ADD CONSTRAINT "Plan_deloadSkippedWeek_check"
  CHECK ("deloadSkippedWeek" IS NULL OR "deloadSkippedWeek" >= 1);
