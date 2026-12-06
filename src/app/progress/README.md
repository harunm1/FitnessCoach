# src/app/progress

The Progress page at `/progress`: streaks, the month calendar, the muscle diagram and statistics, recent runs, body weight and the newest photos.

- `page.tsx`: the page. It loads the finished workouts, runs, weights and training profile, and passes them to the components.
- `error.tsx`: the error screen for this route.
- `photos/`: the photo gallery and uploads.
- `run/`: the action that logs a run by hand.
- `weight/`: the action that logs body weight.

`page.test.tsx` is the test. The logic is in `src/lib/progress/` and the components are in `src/components/progress/`.
