# src/components/session

The workout screen, used at the gym.

- `ExerciseCard.tsx` and `SetTable.tsx`: one exercise with its table of sets. Checking a set logs it and starts that exercise's rest timer.
- `CheckInPanel.tsx`: the optional "How do you feel today?" pain or soreness score before the workout. A score in the stop range blocks logging.
- `WorkoutBar.tsx` and `ActiveWorkoutClock.tsx`: the bar fixed to the bottom of the page with the clock, Pause or Resume and Finish. The clock counts active time only and pauses by itself after 30 idle minutes.
- `SessionSync.tsx` and `SyncStatusPill.tsx`: start the offline set queue, replay it when the browser is online, and show its status.
- `PlateHelper.tsx`: the collapsed "Plates and warm-up" section on a barbell exercise card, for the weight in the next set's box (D53).
- `ReadinessPicker.tsx`: the "How are you feeling today?" choice inside the Start form. `DeloadBanner.tsx`: the label for a deload week. `DiscardWorkoutButton.tsx`: removes an unfinished workout.

The `.test.tsx` files test the clock, banner, discard button, exercise card, plate helper, status pill and workout bar. The logic is in `src/lib/workout/` and `src/lib/offline/`.
