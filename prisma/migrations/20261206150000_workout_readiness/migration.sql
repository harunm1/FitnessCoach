-- Readiness check before a strength session (D56, #91). Additive only: one nullable column
-- with no default, a metadata-only change on PostgreSQL (no table rewrite). Existing
-- workouts read as "no choice made"; code that does not know the column never writes it.
-- Rollback: ALTER TABLE "Workout" DROP CONSTRAINT "Workout_readiness_check";
--           ALTER TABLE "Workout" DROP COLUMN "readiness";

-- AlterTable
ALTER TABLE "Workout" ADD COLUMN     "readiness" TEXT;

-- The three levels the app writes. Adding a CHECK scans the table once under a lock; every
-- existing row is NULL here, so the scan always passes.
ALTER TABLE "Workout" ADD CONSTRAINT "Workout_readiness_check"
  CHECK ("readiness" IS NULL OR "readiness" IN ('TIRED', 'SORE', 'SHORT_ON_TIME'));
