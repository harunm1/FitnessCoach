# src/lib/progress

The logic behind the Progress page: streaks, the calendar, the body map, runs and body weight. Calendar days are worked out in the user's time zone, because workouts are stored in UTC.

- `load.ts`, `loadRuns.ts` and `loadWeights.ts`: the only files that read the database. They return the plain objects in `types.ts`, so everything else is testable without a database.
- `dates.ts` and `view.ts`: calendar days and weeks, the month grid, workouts per day, durations and paces. All pure functions.
- `streaks.ts` and `streakInput.ts`: weekly streaks. Every finished workout counts, imported or live; an imported workout has no plan, so its week is judged against the user's weekly goal.
- `muscles.ts` and `muscleSlugs.ts`: which muscles a workout worked, and the mapping from the library's 17 muscle names to the regions the body diagram draws.
- `runEntry.ts`, `runLimits.ts`, `runPlanDay.ts` and `saveRun.ts`: logging a run by hand. The limits are kept apart from the zod schema so the form can read them without loading zod. A run is stored at 17:00 UTC on its day, which is the same calendar day in Toronto in any season.
- `weight.ts`, `weightLimits.ts` and `weightChart.ts`: body weight entries, their limits and the numbers behind the weight chart.

The `.test.ts` files test each module with logic.
