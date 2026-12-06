# scripts/progress-demo

The schedule behind `scripts/seed-progress-demo.ts`.

- `schedule.ts`: works out the demo workouts from today's date, so the progress page always has a current streak to show. It is pure code with no database access.
- `schedule.test.ts`: the Vitest tests for it.
