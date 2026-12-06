# src/app/history

The workout history at `/history`: finished workouts, newest first, in pages. New workouts appear as they are finished, so the list is built on every visit.

- `page.tsx`: the list.
- `[workoutId]/`: one finished workout with its sets.
- `exercise/[exerciseId]/`: every logged set of one exercise, with a chart.
- `avatar.ts`: the profile photo shown in the nav badge on these pages.
- `error.tsx`: the error screen for this route.

A workout or exercise that belongs to someone else reads as missing and gives a 404. `history-pages.test.tsx` tests the pages; the components are in `src/components/history/` and the logic in `src/lib/history/`.
