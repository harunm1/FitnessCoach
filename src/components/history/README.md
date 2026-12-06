# src/components/history

The workout history pages.

- `HistoryShell.tsx`: the frame of every history page: the app theme, the nav bar and a small label.
- `HistoryList.tsx`: the list of finished workouts, with paging.
- `WorkoutDetailView.tsx`: one workout, with its exercises and sets.
- `ExerciseHistoryView.tsx` and `ExerciseChart.tsx`: every logged set of one exercise, the best set, and a chart of the top weight over time.

`ExerciseChart.test.tsx` and `WorkoutDetailView.test.tsx` are the tests. The data comes from `src/lib/history/`.
