# src/lib/workout

The logic behind logging a workout on the session screen.

- `loadOpenWorkout.ts` and `openClock.ts`: find the user's open workout, with its plan day's exercises in order and the sets logged so far. Both only match the user's own, unfinished workout on one of their active plans.
- `progression.ts`: which plan day comes next.
- `readiness.ts`: the readiness choice (tired, sore, short on time) and how it lowers a strength session. The stored plan is never changed; the lighter session is worked out when the workout is shown.
- `setLogSchema.ts`, `setLogOperation.ts`, `runMetricsSchema.ts` and `weightPlaceholder.ts`: what a logged set or run must look like, whether a save creates or updates, and the hint shown in the weight field.
- `setTable.ts` and `previousSets.ts`: the rules of the set table (fields per exercise, rest choices, row limits, the pain stop rule) and the "previous" column from the last finished workout with that exercise.
- `activeTime.ts`, `duration.ts`, `restClock.ts` and `restRemaining.ts`: the workout clock and rest timer. Duration counts active time only, and the rest countdown is a deadline, so a sleeping screen cannot slow it.
- `queuedSetSchema.ts` and `recordQueuedSet.ts`: write a set that waited in the offline queue. Each applied key is stored in the same transaction as the set, so a replay stores nothing twice.
- `discardWorkout.ts`: removes an unfinished workout and its sets, for the owner only.
- `sessionPaths.ts`: the addresses of the session screens. `useDeviceValue.ts`: a small value kept in this browser's localStorage and shared by the components.

The `.test.ts` files test the logic. `tests/integration/` covers the database parts.
