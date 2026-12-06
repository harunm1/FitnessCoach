# src/lib/plans

Scheduled deload weeks, an easier week every few weeks that lets the body recover. The schedule is fixed and counted from the plan's start, so it needs no model call and no logged history.

- `deloadSchedule.ts`: which week of a plan is a deload week.
- `deloadWeek.ts`: what a deload week changes. Strength days keep their exercises and reps with about half the sets; run days keep their type and pace with half the distance.
- `deloadCarry.ts`: keeps the schedule when the coach saves a new plan, so the week count does not start again.

`deloadSchedule.test.ts`, `deloadWeek.test.ts` and `deloadCarry.test.ts` are the tests.
