# src/app/history/[workoutId]

`page.tsx` shows one finished workout at `/history/<workoutId>`, built fresh on every request. The workout is loaded by id and by the signed-in user, so another user's id gives a 404. The view is `WorkoutDetailView` in `src/components/history/`.
