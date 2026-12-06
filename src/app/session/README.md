# src/app/session

The workout screens.

- `page.tsx`: the landing at `/session`: the next workout with its Start button (and, on a strength day, the "how are you feeling" choice), the last workout, and "Explore by muscle" with the body map. It is built on every request.
- `[id]/`: one workout at `/session/<id>`, where sets are logged.
- `actions.ts`: `startOrResumeWorkout`, `logSet`, `finishWorkout` and `saveRunMetrics`.
- `pauseActions.ts`: pausing and resuming the workout clock. `deloadActions.ts`: skipping a deload week. `discardAction.ts`: discarding an unfinished workout.
- `syncSetAction.ts`: `syncQueuedSet`, which stores a set from the offline queue once, however often it is replayed.
- `bodyMapActions.ts`: `askExerciseCoach`, the coach chat about one exercise from the body map.
- `error.tsx`: the error screen for this route.

The `.test.ts` and `.test.tsx` files test the actions and pages. The logic is in `src/lib/workout/` and `src/lib/offline/`, and the components are in `src/components/session/`.
