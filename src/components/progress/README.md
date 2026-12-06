# src/components/progress

The parts of the Progress page.

- `StreakCards.tsx` and `ActivityCalendar.tsx`: the weekly streaks and the month calendar. `DayDetails.tsx` shows the workouts of the selected day.
- `MuscleMap.tsx` and `MuscleStats.tsx`: the muscle diagram and how many workouts used each muscle, most used first.
- `RunLogSection.tsx` and `RunForm.tsx`: the recent runs and the form to log a run by hand.
- `BodyWeightSection.tsx`, `WeightForm.tsx` and `WeightChart.tsx`: body weight entries and their chart.
- `PhotoStrip.tsx` and `PhotoViewer.tsx`: the newest progress photos, with a link to the full gallery, and the full-size viewer.

The `.test.tsx` files test most of these. The logic is in `src/lib/progress/`.
